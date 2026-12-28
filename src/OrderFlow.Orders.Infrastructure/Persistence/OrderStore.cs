using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using OrderFlow.Orders.Application.Orders;
using OrderFlow.Orders.Domain.Entities;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;
using OrderFlow.Orders.Infrastructure.Outbox;

namespace OrderFlow.Orders.Infrastructure.Persistence;

public sealed class OrderStore(OrdersDbContext database) : IOrderWriter, IOrderReadStore
{
    private static readonly Expression<Func<Order, OrderDto>> Projection = order => new OrderDto(
        order.Id, order.CustomerName, order.TotalAmount, order.Currency, order.Status, order.CreatedAtUtc, order.UpdatedAtUtc);

    public async Task SaveCreatedOrderAsync(Order order, string correlationId, CancellationToken cancellationToken)
    {
        database.Orders.Add(order);
        var integrationEvent = new OrderCreated(Guid.NewGuid(), order.Id, order.TotalAmount, order.Currency, order.CreatedAtUtc);
        database.OutboxMessages.Add(new OutboxMessage
        {
            Id = integrationEvent.EventId,
            EventType = OrderCreated.EventType,
            EventVersion = OrderCreated.Version,
            Payload = System.Text.Encoding.UTF8.GetString(EventJson.Serialize(integrationEvent)),
            CorrelationId = correlationId,
            CreatedAtUtc = order.CreatedAtUtc,
            NextAttemptAtUtc = order.CreatedAtUtc
        });
        // EF Core wraps both INSERTs in the same transaction. A failed outbox insert rolls back the order too.
        await database.SaveChangesAsync(cancellationToken);
    }

    public Task<OrderDto?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        database.Orders.AsNoTracking().Where(order => order.Id == id).Select(Projection).SingleOrDefaultAsync(cancellationToken);

    public async Task<PagedOrders> ListAsync(ListOrdersRequest request, CancellationToken cancellationToken)
    {
        var query = database.Orders.AsNoTracking();
        if (request.Status.HasValue)
        {
            query = query.Where(order => order.Status == request.Status.Value);
        }
        var search = request.Search?.Trim();
        if (!string.IsNullOrEmpty(search))
        {
            query = query.Where(order => EF.Functions.Collate(order.CustomerName, "Latin1_General_100_CI_AI").Contains(search));
        }

        if (!string.IsNullOrEmpty(request.Currency))
        {
            var currency = request.Currency.ToUpperInvariant();
            query = query.Where(order => order.Currency == currency);
        }
        if (request.CreatedFrom is { } from)
        {
            var start = DateTime.SpecifyKind(from.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(order => order.CreatedAtUtc >= start);
        }
        // Inclusive UTC calendar dates, with an exclusive upper bound to retain index-friendly predicates.
        // The maximum DateOnly needs no upper predicate: SQL datetime2 cannot exceed that date.
        if (request.CreatedTo is { } to && to < DateOnly.MaxValue)
        {
            var end = DateTime.SpecifyKind(to.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            query = query.Where(order => order.CreatedAtUtc < end);
        }

        var total = await query.CountAsync(cancellationToken);
        var sorted = request.Sort == OrderSort.Oldest
            ? query.OrderBy(order => order.CreatedAtUtc).ThenBy(order => order.Id)
            : query.OrderByDescending(order => order.CreatedAtUtc).ThenBy(order => order.Id);
        var items = await sorted.Skip((request.Page - 1) * request.PageSize).Take(request.PageSize)
            .Select(Projection).ToListAsync(cancellationToken);
        return new PagedOrders(items, request.Page, request.PageSize, total);
    }
}
