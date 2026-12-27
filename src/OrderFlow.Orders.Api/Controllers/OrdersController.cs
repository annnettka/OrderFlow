using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Orders.Application.Orders;

namespace OrderFlow.Orders.Api.Controllers;

[ApiController]
[Route("api/orders")]
public sealed class OrdersController(CreateOrderHandler createOrder, OrderQueries queries) : ControllerBase
{
    [HttpPost]
    [ProducesResponseType<OrderDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<OrderDto>> Create(CreateOrderRequest request, CancellationToken cancellationToken)
    {
        var correlationId = Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N");
        var order = await createOrder.HandleAsync(request, correlationId, cancellationToken);
        Response.Headers["X-Correlation-ID"] = correlationId;
        return CreatedAtAction(nameof(GetById), new { id = order.Id }, order);
    }

    [HttpGet]
    [ProducesResponseType<PagedOrders>(StatusCodes.Status200OK)]
    [ProducesResponseType<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedOrders>> List([FromQuery] ListOrdersRequest request, CancellationToken cancellationToken) =>
        Ok(await queries.ListAsync(request, cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType<OrderDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrderDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var order = await queries.FindAsync(id, cancellationToken);
        return order is null ? Problem(statusCode: StatusCodes.Status404NotFound, title: "Order not found.") : Ok(order);
    }
}
