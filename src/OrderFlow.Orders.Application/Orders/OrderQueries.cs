using FluentValidation;

namespace OrderFlow.Orders.Application.Orders;

public sealed class OrderQueries(IOrderReadStore store, IValidator<ListOrdersRequest> validator)
{
    public Task<OrderDto?> FindAsync(Guid id, CancellationToken cancellationToken) => store.FindAsync(id, cancellationToken);

    public async Task<PagedOrders> ListAsync(ListOrdersRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAndThrowAsync(request, cancellationToken);
        return await store.ListAsync(request, cancellationToken);
    }
}
