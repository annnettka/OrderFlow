using System.Text;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;

namespace OrderFlow.UnitTests.Orders;

public sealed class IntegrationEventTests
{
    private static OrderCreated ValidEvent() => new(Guid.NewGuid(), Guid.NewGuid(), 12.25m, "USD", DateTime.UtcNow);

    [Fact]
    public void WireContractRoundTripsWithoutCustomerInformation()
    {
        var value = ValidEvent();
        var body = EventJson.Serialize(value);
        Assert.Equal(value, EventJson.Deserialize(body, OrderCreated.EventType, OrderCreated.Version, value.EventId.ToString("D")));
        Assert.DoesNotContain("customer", Encoding.UTF8.GetString(body), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void RejectsMalformedAndUnsupportedContracts()
    {
        var value = ValidEvent();
        Assert.Throws<InvalidIntegrationEventException>(() => EventJson.Deserialize(Encoding.UTF8.GetBytes("{"), OrderCreated.EventType, 1, value.EventId.ToString()));
        Assert.Throws<InvalidIntegrationEventException>(() => EventJson.Deserialize(EventJson.Serialize(value), OrderCreated.EventType, 2, value.EventId.ToString()));
        Assert.Throws<InvalidIntegrationEventException>(() => EventJson.Deserialize(EventJson.Serialize(value), "other.v1", 1, value.EventId.ToString()));
        Assert.Throws<InvalidIntegrationEventException>(() => EventJson.Deserialize(EventJson.Serialize(value), OrderCreated.EventType, 1, Guid.NewGuid().ToString()));
    }

    [Theory]
    [InlineData("-1", "USD")]
    [InlineData("0.001", "USD")]
    [InlineData("1", "US1")]
    public void RejectsInvalidEventValues(string amount, string currency)
    {
        var value = ValidEvent() with { TotalAmount = decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), Currency = currency };
        Assert.Throws<InvalidIntegrationEventException>(() => EventJson.Deserialize(EventJson.Serialize(value), OrderCreated.EventType, 1, value.EventId.ToString()));
    }
}
