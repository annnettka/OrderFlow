using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using OrderFlow.Messaging;
using OrderFlow.Notifications.Worker.Persistence;
using OrderFlow.Notifications.Worker.Processing;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace OrderFlow.Notifications.Worker;

public sealed class NotificationsWorker(
    RabbitMqConnection connection,
    RabbitMqTopology topology,
    IMessagePublisher publisher,
    IServiceScopeFactory scopeFactory,
    IOptions<MessagingOptions> messagingOptions,
    IOptions<NotificationsOptions> notificationsOptions,
    ILogger<NotificationsWorker> logger) : BackgroundService
{
    private string ReadinessPath => notificationsOptions.Value.ReadinessFilePath;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        File.Delete(ReadinessPath);
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try { await ConsumeSessionAsync(stoppingToken); }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
                catch (Exception exception)
                {
                    logger.LogWarning("Notification consumer session unavailable: {ErrorCode}", exception.GetType().Name);
                }
                File.Delete(ReadinessPath);
                await Task.Delay(TimeSpan.FromSeconds(messagingOptions.Value.RecoveryDelaySeconds), stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
        finally
        {
            File.Delete(ReadinessPath);
            logger.LogInformation("Notifications consumer stopped");
        }
    }

    private async Task<bool> DatabaseReadyAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<NotificationsDbContext>();
        return await database.Database.CanConnectAsync(cancellationToken) &&
               !(await database.Database.GetPendingMigrationsAsync(cancellationToken)).Any();
    }

    private async Task ConsumeSessionAsync(CancellationToken stoppingToken)
    {
        if (!await DatabaseReadyAsync(stoppingToken)) return;
        var broker = await connection.GetConnectionAsync(stoppingToken);
        if (!broker.IsOpen) return;
        await using var channel = await broker.CreateChannelAsync(new CreateChannelOptions(
            publisherConfirmationsEnabled: false, publisherConfirmationTrackingEnabled: false, consumerDispatchConcurrency: 1), stoppingToken);
        await topology.DeclareAsync(channel, stoppingToken);
        await channel.BasicQosAsync(0, messagingOptions.Value.PrefetchCount, global: false, cancellationToken: stoppingToken);
        var restart = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var session = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
        channel.ChannelShutdownAsync += (_, _) => { restart.TrySetResult(); return Task.CompletedTask; };
        var consumer = new AsyncEventingBasicConsumer(channel);
        consumer.UnregisteredAsync += (_, _) => { restart.TrySetResult(); return Task.CompletedTask; };
        consumer.ReceivedAsync += async (_, delivery) =>
        {
            if (restart.Task.IsCompleted) return;
            try { await HandleDeliveryAsync(channel, delivery, session.Token); }
            catch (OperationCanceledException) when (session.IsCancellationRequested) { }
            catch (Exception exception)
            {
                // A failed confirmed handoff remains unacked; reopening the channel permits safe redelivery.
                logger.LogWarning("Notification handoff unavailable: {ErrorCode}", exception.GetType().Name);
                restart.TrySetResult();
            }
        };
        var consumerTag = await channel.BasicConsumeAsync(topology.NotificationQueue, autoAck: false, consumer: consumer, cancellationToken: stoppingToken);
        logger.LogInformation("Notifications consumer started for {Queue}", topology.NotificationQueue);
        try
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(notificationsOptions.Value.HealthIntervalSeconds));
            while (channel.IsOpen && !restart.Task.IsCompleted && !stoppingToken.IsCancellationRequested)
            {
                if (!await DatabaseReadyAsync(stoppingToken)) break;
                await File.WriteAllTextAsync(ReadinessPath, "ready", stoppingToken);
                var tick = timer.WaitForNextTickAsync(stoppingToken).AsTask();
                if (await Task.WhenAny(tick, restart.Task) == restart.Task) break;
                if (!await tick) break;
            }
        }
        finally
        {
            await session.CancelAsync();
            File.Delete(ReadinessPath);
            if (channel.IsOpen)
            {
                using var shutdown = new CancellationTokenSource(TimeSpan.FromSeconds(5));
                await channel.BasicCancelAsync(consumerTag, cancellationToken: shutdown.Token);
            }
        }
    }

    private async Task HandleDeliveryAsync(IChannel channel, BasicDeliverEventArgs delivery, CancellationToken stoppingToken)
    {
        var properties = delivery.BasicProperties;
        var body = delivery.Body.ToArray();
        var version = 0;
        var attempt = 0;
        var retry = false;
        string reason;
        try
        {
            version = HeaderInteger(properties.Headers, "event-version", required: true);
            attempt = HeaderInteger(properties.Headers, "x-orderflow-attempt", required: false);
            if (attempt < 0 || attempt > messagingOptions.Value.RetryDelaysSeconds.Length)
                throw new InvalidIntegrationEventException("invalid_attempt");
            var integrationEvent = EventJson.Deserialize(body, properties.Type, version, properties.MessageId);
            if (!Guid.TryParse(properties.CorrelationId, out _))
                throw new InvalidIntegrationEventException("invalid_correlation_id");
            using var logScope = logger.BeginScope(new Dictionary<string, object>
            {
                ["CorrelationId"] = properties.CorrelationId!, ["EventId"] = integrationEvent.EventId
            });
            await using var scope = scopeFactory.CreateAsyncScope();
            var created = await scope.ServiceProvider.GetRequiredService<INotificationProcessor>()
                .ProcessAsync(integrationEvent, properties.CorrelationId!, stoppingToken);
            await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken: stoppingToken);
            logger.LogInformation("Simulated notification {Outcome} for event {EventId} and order {OrderId}",
                created ? "recorded" : "deduplicated", integrationEvent.EventId, integrationEvent.OrderId);
            return;
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { throw; }
        catch (InvalidIntegrationEventException exception) { reason = exception.Message; }
        catch (Exception exception)
        {
            reason = exception.GetType().Name;
            retry = attempt < messagingOptions.Value.RetryDelaysSeconds.Length;
        }

        var headers = properties.Headers is null ? new Dictionary<string, object?>() : new Dictionary<string, object?>(properties.Headers);
        headers["x-orderflow-failure"] = reason;
        headers["x-orderflow-failed-at-utc"] = DateTime.UtcNow.ToString("O");
        headers["x-orderflow-original-exchange"] = delivery.Exchange;
        headers["x-orderflow-original-routing-key"] = delivery.RoutingKey;
        var messageId = properties.MessageId ?? Guid.NewGuid().ToString("D");
        await publisher.PublishAsync(new TransportMessage(messageId, properties.CorrelationId ?? Guid.NewGuid().ToString("N"),
            properties.Type ?? "unknown", version, body, retry ? MessageDestination.Retry : MessageDestination.DeadLetter,
            retry ? attempt + 1 : attempt, headers), stoppingToken);
        await channel.BasicAckAsync(delivery.DeliveryTag, multiple: false, cancellationToken: stoppingToken);
        logger.LogWarning("Notification event {EventId} routed to {Destination}, attempt {Attempt}, reason {Reason}",
            Guid.TryParse(messageId, out var parsedId) ? parsedId.ToString("D") : "invalid",
            retry ? "retry" : "dead-letter", retry ? attempt + 1 : attempt, reason);
    }

    private static int HeaderInteger(IDictionary<string, object?>? headers, string name, bool required)
    {
        if (headers is null || !headers.TryGetValue(name, out var value))
        {
            if (required) throw new InvalidIntegrationEventException("missing_event_version");
            return 0;
        }
        return value switch
        {
            int number => number,
            short number => number,
            byte number => number,
            long number when number is >= int.MinValue and <= int.MaxValue => (int)number,
            _ => throw new InvalidIntegrationEventException("invalid_integer_header")
        };
    }
}
