using System.ComponentModel.DataAnnotations;

namespace OrderFlow.Notifications.Worker;

public sealed class NotificationsOptions
{
    [Required]
    public string ReadinessFilePath { get; init; } = Path.Combine(Path.GetTempPath(), "orderflow-notifications.ready");
    [Range(1, 30)]
    public int HealthIntervalSeconds { get; init; } = 5;
}
