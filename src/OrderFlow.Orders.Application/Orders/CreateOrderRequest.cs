namespace OrderFlow.Orders.Application.Orders;

// Input boundary only. The create-order use case and HTTP endpoint are not implemented yet.
public sealed record CreateOrderRequest(string CustomerName, decimal TotalAmount, string Currency);
