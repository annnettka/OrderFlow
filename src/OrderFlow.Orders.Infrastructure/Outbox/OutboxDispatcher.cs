using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OrderFlow.Messaging;
using OrderFlow.Orders.Infrastructure.Persistence;

namespace OrderFlow.Orders.Infrastructure.Outbox;

public sealed class OutboxDispatcher(
    OrdersDbContext database,
    IMessagePublisher publisher,
    IOptions<OutboxOptions> options,
    TimeProvider timeProvider,
    ILogger<OutboxDispatcher> logger)
{
    public async Task<int> DispatchBatchAsync(CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        var claimId = Guid.NewGuid();
        var leaseUntil = now.AddSeconds(settings.LeaseSeconds);
        // One short atomic UPDATE claims a bounded batch. No transaction spans a broker call.
        var claimed = await database.OutboxMessages.FromSqlInterpolated($"""
            ;WITH candidates AS (
                SELECT TOP ({settings.BatchSize}) * FROM [dbo].[OutboxMessages] WITH (UPDLOCK, READPAST, READCOMMITTEDLOCK)
                WHERE [ProcessedAtUtc] IS NULL AND [AttemptCount] < {settings.MaxAttempts}
                  AND [NextAttemptAtUtc] <= {now} AND ([LockedUntilUtc] IS NULL OR [LockedUntilUtc] <= {now})
                ORDER BY [NextAttemptAtUtc], [CreatedAtUtc], [Id]
            )
            UPDATE candidates SET [LockId] = {claimId}, [LockedUntilUtc] = {leaseUntil}
            OUTPUT INSERTED.*;
            """).AsNoTracking().ToListAsync(cancellationToken);

        var processed = 0;
        foreach (var message in claimed)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var owned = database.OutboxMessages.Where(row => row.Id == message.Id && row.LockId == claimId && row.ProcessedAtUtc == null);
            // Queued rows may have expired while earlier messages were published. Renew only if still owned.
            var renewedUntil = timeProvider.GetUtcNow().UtcDateTime.AddSeconds(settings.LeaseSeconds);
            if (await owned.ExecuteUpdateAsync(update => update.SetProperty(row => row.LockedUntilUtc, renewedUntil), cancellationToken) == 0)
                continue;
            try
            {
                await publisher.PublishAsync(new TransportMessage(message.Id.ToString("D"), message.CorrelationId,
                    message.EventType, message.EventVersion, Encoding.UTF8.GetBytes(message.Payload)), cancellationToken);
                var publishedAt = timeProvider.GetUtcNow().UtcDateTime;
                processed += await owned.ExecuteUpdateAsync(update => update
                    .SetProperty(row => row.ProcessedAtUtc, publishedAt)
                    .SetProperty(row => row.LockId, (Guid?)null)
                    .SetProperty(row => row.LockedUntilUtc, (DateTime?)null)
                    .SetProperty(row => row.LastError, (string?)null), cancellationToken);
                logger.LogInformation("Outbox message {MessageId} confirmed with correlation {CorrelationId}", message.Id, message.CorrelationId);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested) { throw; }
            catch (Exception exception)
            {
                var attempt = message.AttemptCount + 1;
                var retryAt = timeProvider.GetUtcNow().UtcDateTime.Add(settings.RetryDelay(attempt));
                var errorCode = exception.GetType().Name;
                await owned.ExecuteUpdateAsync(update => update
                    .SetProperty(row => row.AttemptCount, attempt)
                    .SetProperty(row => row.NextAttemptAtUtc, retryAt)
                    .SetProperty(row => row.LastError, errorCode)
                    .SetProperty(row => row.LockId, (Guid?)null)
                    .SetProperty(row => row.LockedUntilUtc, (DateTime?)null), cancellationToken);
                logger.LogWarning("Outbox publication failed for {MessageId}, attempt {Attempt}/{MaxAttempts}, error {ErrorCode}",
                    message.Id, attempt, settings.MaxAttempts, errorCode);
            }
        }
        return processed;
    }
}
