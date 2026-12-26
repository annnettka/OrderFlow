using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OrderFlow.Messaging;
using OrderFlow.Orders.Domain.Entities;
using OrderFlow.Orders.Infrastructure.Persistence;
using Testcontainers.MsSql;
using Testcontainers.RabbitMq;

namespace OrderFlow.IntegrationTests;

public sealed class InfrastructureTests
{
    [DockerFact]
    [Trait("Category", "Containers")]
    public async Task MigrationsPersistenceBrokerConnectionAndApiReadinessWorkTogether()
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(4));
        var cancellationToken = timeout.Token;
        await using var sql = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-CU27-ubuntu-22.04").Build();
        var brokerPassword = Guid.NewGuid().ToString("N");
        const string brokerUser = "orderflow-tests";
        await using var rabbit = new RabbitMqBuilder("rabbitmq:4.2-management-alpine")
            .WithUsername(brokerUser).WithPassword(brokerPassword).Build();
        await Task.WhenAll(sql.StartAsync(cancellationToken), rabbit.StartAsync(cancellationToken));

        var connectionString = new SqlConnectionStringBuilder(sql.GetConnectionString()) { InitialCatalog = "OrderFlowTests" }.ConnectionString;
        await using var database = new OrdersDbContext(new DbContextOptionsBuilder<OrdersDbContext>().UseSqlServer(connectionString).Options);
        await database.Database.MigrateAsync(cancellationToken);
        Assert.Empty(await database.Database.GetPendingMigrationsAsync(cancellationToken));

        var order = Order.Create("Ada Lovelace", 15.25m, "USD", DateTime.UtcNow);
        database.Orders.Add(order);
        await database.SaveChangesAsync(cancellationToken);
        database.ChangeTracker.Clear();
        var stored = await database.Orders.SingleAsync(cancellationToken);
        Assert.Equal(order.Id, stored.Id);
        Assert.Equal(15.25m, stored.TotalAmount);
        Assert.Equal(DateTimeKind.Utc, stored.CreatedAtUtc.Kind);
        await Assert.ThrowsAsync<SqlException>(() => database.Database.ExecuteSqlInterpolatedAsync(
            $"UPDATE [dbo].[Orders] SET [TotalAmount] = {-1m} WHERE [Id] = {order.Id}", cancellationToken));

        var options = Options.Create(new RabbitMqOptions
        {
            HostName = rabbit.Hostname,
            Port = rabbit.GetMappedPublicPort(5672),
            UserName = brokerUser,
            Password = brokerPassword
        });
        await using var broker = new RabbitMqConnection(options, NullLogger<RabbitMqConnection>.Instance);
        var connection = await broker.GetConnectionAsync(cancellationToken);
        Assert.True(connection.IsOpen);
        Assert.Same(connection, await broker.GetConnectionAsync(cancellationToken));

        await using var factory = new ApiFactory();
        await using var configuredFactory = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("ConnectionStrings:Orders", connectionString);
            builder.UseSetting("RabbitMq:HostName", rabbit.Hostname);
            builder.UseSetting("RabbitMq:Port", rabbit.GetMappedPublicPort(5672).ToString(System.Globalization.CultureInfo.InvariantCulture));
            builder.UseSetting("RabbitMq:UserName", brokerUser);
            builder.UseSetting("RabbitMq:Password", brokerPassword);
        });
        using var client = configuredFactory.CreateClient();
        using var response = await client.GetAsync("/health/ready", cancellationToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
