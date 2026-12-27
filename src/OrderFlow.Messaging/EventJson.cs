using System.Text.Json;
using OrderFlow.Contracts.Orders;

namespace OrderFlow.Messaging;

public sealed class InvalidIntegrationEventException(string code) : Exception(code);

public static class EventJson
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static byte[] Serialize(OrderCreated value) => JsonSerializer.SerializeToUtf8Bytes(value, Options);

    public static OrderCreated Deserialize(ReadOnlyMemory<byte> payload, string? eventType, int version, string? messageId)
    {
        if (eventType != OrderCreated.EventType || version != OrderCreated.Version)
            throw new InvalidIntegrationEventException("unsupported_contract");
        if (payload.Length > 65_536) throw new InvalidIntegrationEventException("payload_too_large");
        OrderCreated? value;
        try { value = JsonSerializer.Deserialize<OrderCreated>(payload.Span, Options); }
        catch (JsonException) { throw new InvalidIntegrationEventException("malformed_json"); }
        if (value is null || value.EventId == Guid.Empty || value.OrderId == Guid.Empty ||
            !Guid.TryParse(messageId, out var id) || id != value.EventId ||
            value.TotalAmount <= 0 || value.TotalAmount > 9_999_999_999_999_999.99m ||
            decimal.Round(value.TotalAmount, 2) != value.TotalAmount ||
            value.Currency is not { Length: 3 } || value.Currency.Any(character => character is < 'A' or > 'Z') ||
            value.OccurredAtUtc.Kind != DateTimeKind.Utc)
            throw new InvalidIntegrationEventException("invalid_event");
        return value;
    }
}
