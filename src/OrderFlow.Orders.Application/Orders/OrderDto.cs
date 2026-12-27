using System.Text.Json.Serialization;
using OrderFlow.Orders.Domain.Enums;

namespace OrderFlow.Orders.Application.Orders;

public sealed record OrderDto(
    Guid Id,
    string CustomerName,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString | JsonNumberHandling.WriteAsString)] decimal TotalAmount,
    string Currency,
    [property: JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))] OrderStatus Status,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc);

public sealed record PagedOrders(IReadOnlyList<OrderDto> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);
    public bool HasPreviousPage => Page > 1;
    public bool HasNextPage => Page < TotalPages;
}
