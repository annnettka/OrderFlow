namespace OrderFlow.Notifications.Worker.Persistence;

public sealed class NotificationRecord
{
    public Guid EventId { get; set; }
    public Guid OrderId { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = string.Empty;
    public string CorrelationId { get; set; } = string.Empty;
    public DateTime EventOccurredAtUtc { get; set; }
    public DateTime RecordedAtUtc { get; set; }
    public string DeliveryMode { get; set; } = "Simulated";
    public string Result { get; set; } = "Recorded";
}
