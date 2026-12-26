using OrderFlow.Orders.Domain.Enums;
using OrderFlow.Orders.Domain.Exceptions;

namespace OrderFlow.Orders.Domain.Entities;

public sealed class Order
{
    public const int CustomerNameMaxLength = 200;
    public const decimal MaximumTotalAmount = 9_999_999_999_999_999.99m;

    private Order() { }

    public Guid Id { get; private set; }
    public string CustomerName { get; private set; } = string.Empty;
    public decimal TotalAmount { get; private set; }
    public string Currency { get; private set; } = string.Empty;
    public OrderStatus Status { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    public static Order Create(string customerName, decimal totalAmount, string currency, DateTime createdAtUtc)
    {
        var normalizedName = customerName?.Trim();
        if (string.IsNullOrEmpty(normalizedName) || normalizedName.Length > CustomerNameMaxLength)
        {
            throw new DomainException($"Customer name must contain 1 to {CustomerNameMaxLength} characters.");
        }

        if (totalAmount <= 0 || totalAmount > MaximumTotalAmount || decimal.Round(totalAmount, 2) != totalAmount)
        {
            throw new DomainException("Total amount must be positive, fit decimal(18,2), and have at most two decimal places.");
        }

        var normalizedCurrency = currency?.Trim().ToUpperInvariant();
        if (normalizedCurrency is not { Length: 3 } || normalizedCurrency.Any(character => character is < 'A' or > 'Z'))
        {
            throw new DomainException("Currency must be a three-letter code.");
        }

        if (createdAtUtc.Kind != DateTimeKind.Utc)
        {
            throw new DomainException("Creation time must be UTC.");
        }

        return new Order
        {
            Id = Guid.NewGuid(),
            CustomerName = normalizedName,
            TotalAmount = totalAmount,
            Currency = normalizedCurrency,
            Status = OrderStatus.Pending,
            CreatedAtUtc = createdAtUtc
        };
    }
}
