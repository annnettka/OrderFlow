using FluentValidation;
using OrderFlow.Orders.Application.Orders;
using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.UnitTests.Orders;

public sealed class CreateOrderHandlerTests
{
    [Fact]
    public async Task CreatesNormalizedOrderAndPropagatesCancellationAndCorrelation()
    {
        var writer = new RecordingWriter();
        var clock = new FixedClock();
        using var cancellation = new CancellationTokenSource();
        var handler = new CreateOrderHandler(new CreateOrderRequestValidator(), writer, clock);
        var result = await handler.HandleAsync(new CreateOrderRequest(" Ada ", 12.50m, "usd"), "trace-1", cancellation.Token);
        Assert.Equal("Ada", result.CustomerName);
        Assert.Equal("USD", result.Currency);
        Assert.Equal(clock.GetUtcNow().UtcDateTime, result.CreatedAtUtc);
        Assert.Equal(result.Id, writer.Order!.Id);
        Assert.Equal("trace-1", writer.CorrelationId);
        Assert.Equal(cancellation.Token, writer.CancellationToken);
    }

    [Fact]
    public async Task InvalidInputNeverReachesPersistence()
    {
        var writer = new RecordingWriter();
        var handler = new CreateOrderHandler(new CreateOrderRequestValidator(), writer, TimeProvider.System);
        await Assert.ThrowsAsync<ValidationException>(() => handler.HandleAsync(new CreateOrderRequest("", -1, "U"), "trace", default));
        Assert.Null(writer.Order);
    }

    [Theory]
    [InlineData(0, 20)]
    [InlineData(1, 0)]
    [InlineData(1, 101)]
    [InlineData(1000001, 20)]
    public async Task RejectsInvalidPagination(int page, int pageSize)
    {
        var result = await new ListOrdersRequestValidator().ValidateAsync(new ListOrdersRequest { Page = page, PageSize = pageSize });
        Assert.False(result.IsValid);
    }

    private sealed class FixedClock : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(2026, 12, 1, 12, 0, 0, TimeSpan.Zero);
    }

    private sealed class RecordingWriter : IOrderWriter
    {
        public Order? Order { get; private set; }
        public string? CorrelationId { get; private set; }
        public CancellationToken CancellationToken { get; private set; }
        public Task SaveCreatedOrderAsync(Order order, string correlationId, CancellationToken cancellationToken)
        {
            Order = order;
            CorrelationId = correlationId;
            CancellationToken = cancellationToken;
            return Task.CompletedTask;
        }
    }
}
