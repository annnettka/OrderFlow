using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.Orders.Application.Orders;

public interface IOrderWriter
{
    // Commit the order and its integration event atomically before returning.
    Task SaveCreatedOrderAsync(Order order, string correlationId, CancellationToken cancellationToken);
}

public interface IOrderReadStore
{
    Task<OrderDto?> FindAsync(Guid id, CancellationToken cancellationToken);
    Task<PagedOrders> ListAsync(ListOrdersRequest request, CancellationToken cancellationToken);
}
