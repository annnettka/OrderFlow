using System.Text.Json.Serialization;

namespace OrderFlow.Orders.Application.Orders;

public sealed record CreateOrderRequest(
    string CustomerName,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal TotalAmount,
    string Currency);
