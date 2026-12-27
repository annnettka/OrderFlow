using Microsoft.Extensions.Options;
using OrderFlow.Contracts.Orders;
using RabbitMQ.Client;

namespace OrderFlow.Messaging;

public sealed class RabbitMqTopology(IOptions<MessagingOptions> options)
{
    public string EventsExchange => $"{options.Value.Namespace}.events";
    public string NotificationQueue => $"{options.Value.Namespace}.notifications.order-created.v1";
    public string RetryExchange => $"{options.Value.Namespace}.notifications.retry";
    public string DeadLetterExchange => $"{options.Value.Namespace}.notifications.dead-letter";
    public string DeadLetterQueue => $"{options.Value.Namespace}.notifications.dead-letter.v1";
    public string RetryQueue(int attempt) => $"{options.Value.Namespace}.notifications.retry.{attempt}";
    public static string RetryKey(int attempt) => $"{OrderCreated.EventType}.retry.{attempt}";

    public async Task DeclareAsync(IChannel channel, CancellationToken cancellationToken)
    {
        await channel.ExchangeDeclareAsync(EventsExchange, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: cancellationToken);
        await channel.ExchangeDeclareAsync(RetryExchange, ExchangeType.Direct, durable: true, autoDelete: false, cancellationToken: cancellationToken);
        await channel.ExchangeDeclareAsync(DeadLetterExchange, ExchangeType.Direct, durable: true, autoDelete: false, cancellationToken: cancellationToken);
        await channel.QueueDeclareAsync(DeadLetterQueue, durable: true, exclusive: false, autoDelete: false,
            arguments: QueueArguments(), cancellationToken: cancellationToken);
        await channel.QueueBindAsync(DeadLetterQueue, DeadLetterExchange, OrderCreated.EventType, cancellationToken: cancellationToken);
        await channel.QueueDeclareAsync(NotificationQueue, durable: true, exclusive: false, autoDelete: false,
            arguments: QueueArguments(DeadLetterExchange), cancellationToken: cancellationToken);
        await channel.QueueBindAsync(NotificationQueue, EventsExchange, OrderCreated.EventType, cancellationToken: cancellationToken);
        for (var index = 0; index < options.Value.RetryDelaysSeconds.Length; index++)
        {
            var arguments = QueueArguments(EventsExchange);
            arguments["x-message-ttl"] = options.Value.RetryDelaysSeconds[index] * 1000;
            await channel.QueueDeclareAsync(RetryQueue(index + 1), durable: true, exclusive: false, autoDelete: false,
                arguments: arguments, cancellationToken: cancellationToken);
            await channel.QueueBindAsync(RetryQueue(index + 1), RetryExchange, RetryKey(index + 1), cancellationToken: cancellationToken);
        }
    }

    private Dictionary<string, object?> QueueArguments(string? deadLetterExchange = null)
    {
        var arguments = new Dictionary<string, object?>
        {
            ["x-queue-type"] = "quorum",
            ["x-max-length"] = options.Value.MaxQueueLength,
            ["x-overflow"] = "reject-publish"
        };
        if (deadLetterExchange is not null)
        {
            arguments["x-dead-letter-exchange"] = deadLetterExchange;
            arguments["x-dead-letter-routing-key"] = OrderCreated.EventType;
            arguments["x-dead-letter-strategy"] = "at-least-once";
            arguments["x-delivery-limit"] = 20;
        }
        return arguments;
    }
}
