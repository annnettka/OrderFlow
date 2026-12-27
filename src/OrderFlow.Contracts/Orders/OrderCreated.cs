namespace OrderFlow.Contracts.Orders;

// V1 wire contract. EventId is the durable consumer idempotency key; timestamps are always UTC.
// Keep contracts free of domain types, transport headers, and customer personal information.
public sealed record OrderCreated(
    Guid EventId,
    Guid OrderId,
    decimal TotalAmount,
    string Currency,
    DateTime OccurredAtUtc)
{
    public const string EventType = "orders.order-created.v1";
    public const int Version = 1;
}
