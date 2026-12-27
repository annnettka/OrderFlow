using FluentValidation;
using OrderFlow.Orders.Domain.Enums;

namespace OrderFlow.Orders.Application.Orders;

public enum OrderSort { Newest, Oldest }

public sealed class ListOrdersRequest
{
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
    public OrderStatus? Status { get; init; }
    public string? Search { get; init; }
    public OrderSort Sort { get; init; } = OrderSort.Newest;
}

public sealed class ListOrdersRequestValidator : AbstractValidator<ListOrdersRequest>
{
    public ListOrdersRequestValidator()
    {
        RuleFor(request => request.Page).InclusiveBetween(1, 1_000_000);
        RuleFor(request => request.PageSize).InclusiveBetween(1, 100);
        RuleFor(request => request.Status).IsInEnum().When(request => request.Status.HasValue);
        RuleFor(request => request.Search).MaximumLength(200);
        RuleFor(request => request.Sort).IsInEnum();
    }
}
