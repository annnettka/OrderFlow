using FluentValidation.TestHelper;
using OrderFlow.Orders.Application.Orders;

namespace OrderFlow.UnitTests.Orders;

public sealed class CreateOrderRequestValidatorTests
{
    private readonly CreateOrderRequestValidator _validator = new();

    [Fact]
    public async Task ValidInputMatchesDomainNormalizationRules()
    {
        var result = await _validator.TestValidateAsync(new CreateOrderRequest(" Ada ", 15.25m, " usd "));
        result.ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public async Task ReportsAllInvalidInputFields()
    {
        var result = await _validator.TestValidateAsync(new CreateOrderRequest(" ", 0.001m, "U1"));
        result.ShouldHaveValidationErrorFor(request => request.CustomerName);
        result.ShouldHaveValidationErrorFor(request => request.TotalAmount);
        result.ShouldHaveValidationErrorFor(request => request.Currency);
    }
}
