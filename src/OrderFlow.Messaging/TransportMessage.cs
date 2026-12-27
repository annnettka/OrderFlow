namespace OrderFlow.Messaging;

public enum MessageDestination { Events, Retry, DeadLetter }

public sealed record TransportMessage(
    string MessageId,
    string CorrelationId,
    string EventType,
    int EventVersion,
    ReadOnlyMemory<byte> Body,
    MessageDestination Destination = MessageDestination.Events,
    int Attempt = 0,
    IReadOnlyDictionary<string, object?>? Headers = null);

public interface IMessagePublisher
{
    // Completes only after broker confirmation. Returned/unroutable and nacked messages fail publication.
    Task PublishAsync(TransportMessage message, CancellationToken cancellationToken);
}
