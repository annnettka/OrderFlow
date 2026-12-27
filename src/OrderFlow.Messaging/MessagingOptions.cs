using System.ComponentModel.DataAnnotations;

namespace OrderFlow.Messaging;

public sealed class MessagingOptions
{
    public const string SectionName = "Messaging";
    [Required, RegularExpression("^[a-zA-Z0-9._-]{1,64}$")]
    public string Namespace { get; init; } = "orderflow";
    [Range(1, 100)]
    public ushort PrefetchCount { get; init; } = 10;
    [Range(1, 30)]
    public int PublishTimeoutSeconds { get; init; } = 10;
    [Range(1, 60)]
    public int RecoveryDelaySeconds { get; init; } = 5;
    [Range(100, 1_000_000)]
    public int MaxQueueLength { get; init; } = 100_000;
    public int[] RetryDelaysSeconds { get; set; } = [5, 30, 120];
}
