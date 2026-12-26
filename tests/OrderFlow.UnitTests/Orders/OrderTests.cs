using OrderFlow.Orders.Domain.Entities;
using OrderFlow.Orders.Domain.Enums;
using OrderFlow.Orders.Domain.Exceptions;

namespace OrderFlow.UnitTests.Orders;

public sealed class OrderTests
{
    private static readonly DateTime CreatedAt = new(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void CreateNormalizesInputAndStartsPending()
    {
        var order = Order.Create("  Ada Lovelace  ", 120.50m, " usd ", CreatedAt);

        Assert.NotEqual(Guid.Empty, order.Id);
        Assert.Equal("Ada Lovelace", order.CustomerName);
        Assert.Equal(120.50m, order.TotalAmount);
        Assert.Equal("USD", order.Currency);
        Assert.Equal(OrderStatus.Pending, order.Status);
        Assert.Equal(CreatedAt, order.CreatedAtUtc);
        Assert.Null(order.UpdatedAtUtc);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void CreateRejectsMissingCustomer(string name) =>
        Assert.Throws<DomainException>(() => Order.Create(name, 1m, "USD", CreatedAt));

    [Fact]
    public void CreateRejectsOversizedCustomer() =>
        Assert.Throws<DomainException>(() => Order.Create(new string('a', 201), 1m, "USD", CreatedAt));

    [Theory]
    [InlineData("US")]
    [InlineData("US1")]
    [InlineData("ＵＳＤ")]
    public void CreateRejectsInvalidCurrency(string currency) =>
        Assert.Throws<DomainException>(() => Order.Create("Ada", 1m, currency, CreatedAt));

    [Fact]
    public void CreateRejectsAmountsThatCannotBeStoredExactly()
    {
        foreach (var amount in new[] { 0m, -1m, 0.001m, Order.MaximumTotalAmount + 0.01m })
        {
            Assert.Throws<DomainException>(() => Order.Create("Ada", amount, "USD", CreatedAt));
        }
    }

    [Fact]
    public void CreateRejectsNonUtcTimestamp() =>
        Assert.Throws<DomainException>(() => Order.Create("Ada", 1m, "USD", DateTime.SpecifyKind(CreatedAt, DateTimeKind.Unspecified)));
}
