using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;
using OrderFlow.Notifications.Worker.Persistence;

namespace OrderFlow.Notifications.Worker.Processing;

public interface INotificationProcessor
{
    Task<bool> ProcessAsync(OrderCreated integrationEvent, string correlationId, CancellationToken cancellationToken);
}

public sealed class NotificationProcessor(NotificationsDbContext database, TimeProvider timeProvider) : INotificationProcessor
{
    public async Task<bool> ProcessAsync(OrderCreated integrationEvent, string correlationId, CancellationToken cancellationToken)
    {
        var existing = await database.Notifications.AsNoTracking().SingleOrDefaultAsync(record => record.EventId == integrationEvent.EventId, cancellationToken);
        if (existing is not null) return VerifyDuplicate(existing, integrationEvent);
        database.Notifications.Add(new NotificationRecord
        {
            EventId = integrationEvent.EventId, OrderId = integrationEvent.OrderId,
            TotalAmount = integrationEvent.TotalAmount, Currency = integrationEvent.Currency,
            CorrelationId = correlationId, EventOccurredAtUtc = integrationEvent.OccurredAtUtc,
            RecordedAtUtc = timeProvider.GetUtcNow().UtcDateTime
        });
        try
        {
            await database.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
        {
            // Concurrent inserts are fenced by the durable EventId primary key.
            database.ChangeTracker.Clear();
            existing = await database.Notifications.AsNoTracking().SingleAsync(record => record.EventId == integrationEvent.EventId, cancellationToken);
            return VerifyDuplicate(existing, integrationEvent);
        }
    }

    private static bool VerifyDuplicate(NotificationRecord existing, OrderCreated integrationEvent)
    {
        if (existing.OrderId != integrationEvent.OrderId || existing.TotalAmount != integrationEvent.TotalAmount ||
            existing.Currency != integrationEvent.Currency || existing.EventOccurredAtUtc != integrationEvent.OccurredAtUtc)
            throw new InvalidIntegrationEventException("conflicting_event_id");
        return false;
    }
}
