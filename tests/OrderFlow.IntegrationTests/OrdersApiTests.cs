using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OrderFlow.Orders.Application.Orders;
using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.IntegrationTests;

[Collection("MVP infrastructure")]
public sealed class OrdersApiTests(MvpFixture fixture)
{
    [DockerFact]
    public async Task CurrencyAndInclusiveUtcDatesFilterTheEntireCollectionBeforePagination()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var database = MvpFixture.OrdersContext(connectionString);
        var day = new DateTime(2026, 12, 5, 0, 0, 0, DateTimeKind.Utc);
        database.Orders.AddRange(
            Order.Create("Range Before", 1, "EUR", day.AddTicks(-1)),
            Order.Create("Range Start", 2, "EUR", day),
            Order.Create("Range End", 3, "EUR", day.AddDays(1).AddTicks(-1)),
            Order.Create("Range Other Currency", 4, "USD", day.AddHours(12)),
            Order.Create("Range After", 5, "EUR", day.AddDays(1)));
        await database.SaveChangesAsync();
        await using var factory = fixture.Api(connectionString);
        using var client = factory.CreateClient();
        const string query = "/api/orders?currency=eur&createdFrom=2026-12-05&createdTo=2026-12-05&sort=oldest&pageSize=1&search=Range&status=Pending";
        var first = (await client.GetFromJsonAsync<PagedOrders>(query))!;
        var second = (await client.GetFromJsonAsync<PagedOrders>(query + "&page=2"))!;
        Assert.Equal(2, first.TotalCount);
        Assert.Equal(2, first.TotalPages);
        Assert.Equal("Range Start", Assert.Single(first.Items).CustomerName);
        Assert.Equal("Range End", Assert.Single(second.Items).CustomerName);
        Assert.True(first.HasNextPage);
        Assert.True(second.HasPreviousPage);
        Assert.Equal(3, (await client.GetFromJsonAsync<PagedOrders>("/api/orders?createdFrom=2026-12-05&createdTo=2026-12-05"))!.TotalCount);
        Assert.Equal(4, (await client.GetFromJsonAsync<PagedOrders>("/api/orders?currency=EUR"))!.TotalCount);
        Assert.Equal(5, (await client.GetFromJsonAsync<PagedOrders>("/api/orders?createdTo=9999-12-31"))!.TotalCount);
        Assert.Equal(5, (await client.GetFromJsonAsync<PagedOrders>("/api/orders"))!.TotalCount);
    }

    [DockerFact]
    public async Task InvalidCurrencyOrCalendarRangesReturnValidationProblemDetails()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var factory = fixture.Api(connectionString);
        using var client = factory.CreateClient();
        foreach (var query in new[]
        {
            "currency=EU", "currency=EURO", "currency=E1R", "currency=%20EUR%20",
            "createdFrom=2026-02-30", "createdTo=not-a-date",
            "createdFrom=2026-12-06&createdTo=2026-12-05"
        })
        {
            using var response = await client.GetAsync("/api/orders?" + query);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
            var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(problem.GetProperty("errors").EnumerateObject().Any());
        }
        await using var database = MvpFixture.OrdersContext(connectionString);
        Assert.Empty(await database.Orders.ToListAsync());
    }

    [DockerFact]
    public async Task CreateReturnsLocationAndRetrievablePersistedOrderWithExactMoney()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var factory = fixture.Api(connectionString);
        using var client = factory.CreateClient();
        using var response = await client.PostAsJsonAsync("/api/orders", new
        {
            customerName = "  Ada Lovelace  ", totalAmount = "9007199254740993.01", currency = " usd "
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.NotNull(response.Headers.Location);
        Assert.True(response.Headers.Contains("X-Correlation-ID"));
        var created = (await response.Content.ReadFromJsonAsync<OrderDto>())!;
        Assert.Equal("Ada Lovelace", created.CustomerName);
        Assert.Equal(9007199254740993.01m, created.TotalAmount);
        Assert.Equal("USD", created.Currency);
        Assert.Equal(DateTimeKind.Utc, created.CreatedAtUtc.Kind);
        var retrieved = await client.GetFromJsonAsync<OrderDto>(response.Headers.Location);
        Assert.Equal(created, retrieved);
        await using var database = MvpFixture.OrdersContext(connectionString);
        Assert.Equal(created.Id, (await database.Orders.SingleAsync()).Id);
    }

    [DockerFact]
    public async Task InvalidRequestsReturnProblemDetailsAndDoNotPersist()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var factory = fixture.Api(connectionString);
        using var client = factory.CreateClient();
        using var response = await client.PostAsJsonAsync("/api/orders", new CreateOrderRequest(" ", 0.001m, "1"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(3, body.GetProperty("errors").EnumerateObject().Count());
        foreach (var query in new[] { "page=0", "pageSize=101", "status=invalid", "sort=invalid", "page=1000001" })
        {
            using var invalid = await client.GetAsync("/api/orders?" + query);
            Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
            Assert.Equal("application/problem+json", invalid.Content.Headers.ContentType?.MediaType);
        }
        using var missing = await client.GetAsync($"/api/orders/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("application/problem+json", missing.Content.Headers.ContentType?.MediaType);
        await using var database = MvpFixture.OrdersContext(connectionString);
        Assert.Empty(await database.Orders.ToListAsync());
    }

    [DockerFact]
    public async Task CollectionSupportsSearchStatusPaginationAndDeterministicDateOrdering()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var database = MvpFixture.OrdersContext(connectionString);
        var date = new DateTime(2026, 12, 1, 12, 0, 0, DateTimeKind.Utc);
        database.Orders.AddRange(
            Order.Create("Ada First", 1, "USD", date),
            Order.Create("Ada Second", 2, "USD", date.AddMinutes(1)),
            Order.Create("Other Customer", 3, "EUR", date.AddMinutes(2)),
            Order.Create("Ada Third", 4, "USD", date.AddMinutes(3)));
        await database.SaveChangesAsync();
        await database.Database.ExecuteSqlRawAsync("UPDATE dbo.Orders SET Status = 'Completed' WHERE CustomerName = 'Ada Third'");
        await using var factory = fixture.Api(connectionString);
        using var client = factory.CreateClient();
        var newest = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?pageSize=2"))!;
        Assert.Equal(4, newest.TotalCount);
        Assert.Equal(2, newest.TotalPages);
        Assert.True(newest.HasNextPage);
        Assert.Equal("Ada Third", newest.Items[0].CustomerName);
        var second = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?pageSize=2&page=2"))!;
        Assert.Equal("Ada First", second.Items[^1].CustomerName);
        Assert.Empty(newest.Items.Select(order => order.Id).Intersect(second.Items.Select(order => order.Id)));
        var filtered = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?search=ADA&status=Pending&sort=Oldest&pageSize=1"))!;
        Assert.Equal(2, filtered.TotalCount);
        Assert.Equal("Ada First", Assert.Single(filtered.Items).CustomerName);
        var empty = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?search=does-not-exist"))!;
        Assert.Empty(empty.Items);
        Assert.Equal(0, empty.TotalCount);

        database.Orders.AddRange(Order.Create("Tie A", 1, "USD", date.AddDays(1)), Order.Create("Tie B", 1, "USD", date.AddDays(1)));
        await database.SaveChangesAsync();
        var tied = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?search=Tie"))!;
        var repeated = (await client.GetFromJsonAsync<PagedOrders>("/api/orders?search=Tie"))!;
        Assert.Equal(tied.Items.Select(order => order.Id), repeated.Items.Select(order => order.Id));
    }
}
