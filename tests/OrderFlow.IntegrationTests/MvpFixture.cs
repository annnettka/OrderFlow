using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using OrderFlow.Messaging;
using OrderFlow.Orders.Infrastructure.Persistence;
using Testcontainers.MsSql;
using Testcontainers.RabbitMq;

[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace OrderFlow.IntegrationTests;

[CollectionDefinition("MVP infrastructure")]
public sealed class MvpCollection : ICollectionFixture<MvpFixture>;

public sealed class MvpFixture : IAsyncLifetime
{
    private MsSqlContainer? _sql;
    private RabbitMqContainer? _rabbit;
    private readonly string _brokerPassword = Guid.NewGuid().ToString("N");
    private readonly SemaphoreSlim _startLock = new(1);

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task StartAsync()
    {
        await _startLock.WaitAsync();
        try
        {
            if (_sql is not null) return;
            _sql = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-CU27-ubuntu-22.04").Build();
            _rabbit = new RabbitMqBuilder("rabbitmq:4.2-management-alpine")
                .WithUsername("orderflow-tests").WithPassword(_brokerPassword).Build();
            using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(4));
            await Task.WhenAll(_sql.StartAsync(timeout.Token), _rabbit.StartAsync(timeout.Token));
        }
        finally { _startLock.Release(); }
    }

    public RabbitMqOptions BrokerOptions => new()
    {
        HostName = _rabbit!.Hostname,
        Port = _rabbit.GetMappedPublicPort(5672),
        UserName = "orderflow-tests",
        Password = _brokerPassword
    };

    public string NewConnectionString() => new SqlConnectionStringBuilder(_sql!.GetConnectionString())
    {
        InitialCatalog = "OrderFlowTests_" + Guid.NewGuid().ToString("N")
    }.ConnectionString;

    public async Task<string> CreateOrdersDatabaseAsync()
    {
        await StartAsync();
        var connectionString = NewConnectionString();
        await using var context = OrdersContext(connectionString);
        await context.Database.MigrateAsync();
        return connectionString;
    }

    public static OrdersDbContext OrdersContext(string connectionString) =>
        new(new DbContextOptionsBuilder<OrdersDbContext>().UseSqlServer(connectionString).Options);

    public WebApplicationFactory<Program> Api(string connectionString) => new ApiFactory().WithWebHostBuilder(builder =>
    {
        builder.UseSetting("ConnectionStrings:Orders", connectionString);
        builder.UseSetting("RabbitMq:HostName", BrokerOptions.HostName);
        builder.UseSetting("RabbitMq:Port", BrokerOptions.Port.ToString(System.Globalization.CultureInfo.InvariantCulture));
        builder.UseSetting("RabbitMq:UserName", BrokerOptions.UserName);
        builder.UseSetting("RabbitMq:Password", BrokerOptions.Password);
        builder.UseSetting("Outbox:Enabled", "false");
    });

    public async Task DisposeAsync()
    {
        if (_rabbit is not null) await _rabbit.DisposeAsync();
        if (_sql is not null) await _sql.DisposeAsync();
        _startLock.Dispose();
    }
}
