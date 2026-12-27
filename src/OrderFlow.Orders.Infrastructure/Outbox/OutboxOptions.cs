using System.ComponentModel.DataAnnotations;

namespace OrderFlow.Orders.Infrastructure.Outbox;

public sealed class OutboxOptions
{
    public const string SectionName = "Outbox";
    public bool Enabled { get; init; } = true;
    [Range(1, 100)] public int BatchSize { get; init; } = 20;
    [Range(100, 60_000)] public int PollIntervalMilliseconds { get; init; } = 1000;
    [Range(1, 20)] public int MaxAttempts { get; init; } = 8;
    [Range(1, 60)] public int BaseRetrySeconds { get; init; } = 2;
    [Range(1, 3600)] public int MaxRetrySeconds { get; init; } = 300;
    // Always exceeds the messaging publish timeout (at most 30 seconds).
    [Range(120, 3600)] public int LeaseSeconds { get; init; } = 120;

    public TimeSpan RetryDelay(int attempt) => TimeSpan.FromSeconds(
        Math.Min(MaxRetrySeconds, BaseRetrySeconds * Math.Pow(2, Math.Clamp(attempt - 1, 0, 20))));
}
