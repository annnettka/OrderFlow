using FluentValidation;
using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.Orders.Application.Orders;

public sealed class CreateOrderRequestValidator : AbstractValidator<CreateOrderRequest>
{
    public CreateOrderRequestValidator()
    {
        RuleFor(request => request.CustomerName)
            .NotEmpty()
            .Must(name => name is not null && name.Trim().Length <= Order.CustomerNameMaxLength)
            .WithMessage($"Customer name must contain at most {Order.CustomerNameMaxLength} characters after trimming.");

        RuleFor(request => request.TotalAmount)
            .GreaterThan(0)
            .LessThanOrEqualTo(Order.MaximumTotalAmount)
            .Must(amount => decimal.Round(amount, 2) == amount)
            .WithMessage("Total amount must have at most two decimal places.");

        RuleFor(request => request.Currency)
            .NotEmpty()
            .Must(currency => currency?.Trim() is { Length: 3 } value &&
                              value.All(character => character is >= 'A' and <= 'Z' or >= 'a' and <= 'z'))
            .WithMessage("Currency must be a three-letter code.");
    }
}
