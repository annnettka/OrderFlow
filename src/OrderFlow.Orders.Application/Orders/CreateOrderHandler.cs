using FluentValidation;
using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.Orders.Application.Orders;

public sealed class CreateOrderHandler(
    IValidator<CreateOrderRequest> validator,
    IOrderWriter writer,
    TimeProvider timeProvider)
{
    public async Task<OrderDto> HandleAsync(CreateOrderRequest request, string correlationId, CancellationToken cancellationToken)
    {
        await validator.ValidateAndThrowAsync(request, cancellationToken);
        var order = Order.Create(request.CustomerName, request.TotalAmount, request.Currency, timeProvider.GetUtcNow().UtcDateTime);
        await writer.SaveCreatedOrderAsync(order, correlationId, cancellationToken);
        return new OrderDto(order.Id, order.CustomerName, order.TotalAmount, order.Currency,
            order.Status, order.CreatedAtUtc, order.UpdatedAtUtc);
    }
}
