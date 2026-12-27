using Microsoft.Extensions.Options;
using RabbitMQ.Client;

namespace OrderFlow.Messaging;

public sealed class RabbitMqPublisher(
    RabbitMqConnection connection,
    RabbitMqTopology topology,
    IOptions<MessagingOptions> options) : IMessagePublisher
{
    public async Task PublishAsync(TransportMessage message, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.Value.PublishTimeoutSeconds));
        var token = timeout.Token;
        var broker = await connection.GetConnectionAsync(token);
        // A channel belongs to this call only; concurrent consumers/publishers never share channel state.
        await using var channel = await broker.CreateChannelAsync(new CreateChannelOptions(
            publisherConfirmationsEnabled: true, publisherConfirmationTrackingEnabled: true), token);
        await topology.DeclareAsync(channel, token);
        var headers = message.Headers is null ? new Dictionary<string, object?>() : new Dictionary<string, object?>(message.Headers);
        headers["event-version"] = message.EventVersion;
        headers["x-orderflow-attempt"] = message.Attempt;
        var properties = new BasicProperties
        {
            MessageId = message.MessageId,
            CorrelationId = message.CorrelationId,
            Type = message.EventType,
            ContentType = "application/json",
            ContentEncoding = "utf-8",
            Persistent = true,
            Headers = headers
        };
        var (exchange, key) = message.Destination switch
        {
            MessageDestination.Events => (topology.EventsExchange, message.EventType),
            MessageDestination.Retry when message.Attempt >= 1 && message.Attempt <= options.Value.RetryDelaysSeconds.Length =>
                (topology.RetryExchange, RabbitMqTopology.RetryKey(message.Attempt)),
            MessageDestination.DeadLetter => (topology.DeadLetterExchange, OrderFlow.Contracts.Orders.OrderCreated.EventType),
            _ => throw new ArgumentOutOfRangeException(nameof(message))
        };
        await channel.BasicPublishAsync(exchange, key, mandatory: true, basicProperties: properties, body: message.Body, cancellationToken: token);
    }
}
