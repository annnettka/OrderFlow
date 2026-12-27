using System.Collections.Concurrent;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;
using OrderFlow.Notifications.Worker;
using OrderFlow.Notifications.Worker.Persistence;
using OrderFlow.Notifications.Worker.Processing;
using RabbitMQ.Client;

namespace OrderFlow.IntegrationTests;

public sealed class ProcessingProbe
{
    private int _calls;
    private int _completed;
    public int FailuresBeforeSuccess { get; init; }
    public bool AlwaysFail { get; init; }
    public int Calls => Volatile.Read(ref _calls);
    public int Completed => Volatile.Read(ref _completed);
    public ConcurrentQueue<DateTimeOffset> CallTimes { get; } = new();

    public async Task<bool> RunAsync(NotificationProcessor processor, OrderCreated integrationEvent, string correlationId, CancellationToken token)
    {
        var call = Interlocked.Increment(ref _calls);
        CallTimes.Enqueue(DateTimeOffset.UtcNow);
        if (AlwaysFail || call <= FailuresBeforeSuccess) throw new IOException("test-only transient failure");
        var created = await processor.ProcessAsync(integrationEvent, correlationId, token);
        Interlocked.Increment(ref _completed);
        return created;
    }
}

public sealed class ProbeProcessor(NotificationProcessor processor, ProcessingProbe probe) : INotificationProcessor
{
    public Task<bool> ProcessAsync(OrderCreated integrationEvent, string correlationId, CancellationToken cancellationToken) =>
        probe.RunAsync(processor, integrationEvent, correlationId, cancellationToken);
}

public sealed class MessagingHarness : IAsyncDisposable
{
    public required ServiceProvider Services { get; init; }
    public required string ConnectionString { get; init; }
    public required string Namespace { get; init; }
    public required string ReadinessPath { get; init; }
    public required ProcessingProbe Probe { get; init; }
    private NotificationsWorker? _worker;
    public IMessagePublisher Publisher => Services.GetRequiredService<IMessagePublisher>();
    public RabbitMqTopology Topology => Services.GetRequiredService<RabbitMqTopology>();
    public RabbitMqConnection Connection => Services.GetRequiredService<RabbitMqConnection>();

    public static NotificationsDbContext Context(string connectionString) => new(
        new DbContextOptionsBuilder<NotificationsDbContext>().UseSqlServer(connectionString).Options);

    public static async Task<MessagingHarness> CreateAsync(MvpFixture fixture, ProcessingProbe? probe = null,
        bool startConsumer = true, string? connectionString = null, string? messagingNamespace = null)
    {
        await fixture.StartAsync();
        connectionString ??= fixture.NewConnectionString();
        await using (var database = Context(connectionString)) await database.Database.MigrateAsync();
        messagingNamespace ??= "tests." + Guid.NewGuid().ToString("N");
        var readinessPath = Path.Combine(Path.GetTempPath(), "orderflow-test-" + Guid.NewGuid().ToString("N"));
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Notifications"] = connectionString,
            ["RabbitMq:HostName"] = fixture.BrokerOptions.HostName,
            ["RabbitMq:Port"] = fixture.BrokerOptions.Port.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["RabbitMq:UserName"] = fixture.BrokerOptions.UserName,
            ["RabbitMq:Password"] = fixture.BrokerOptions.Password,
            ["Messaging:Namespace"] = messagingNamespace,
            ["Messaging:RetryDelaysSeconds:0"] = "1",
            ["Messaging:RetryDelaysSeconds:1"] = "1",
            ["Messaging:RecoveryDelaySeconds"] = "1",
            ["Notifications:HealthIntervalSeconds"] = "1",
            ["Notifications:ReadinessFilePath"] = readinessPath
        }).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddNotifications(configuration);
        var actualProbe = probe ?? new ProcessingProbe();
        services.AddScoped<NotificationProcessor>();
        services.AddScoped<INotificationProcessor>(provider => new ProbeProcessor(provider.GetRequiredService<NotificationProcessor>(), actualProbe));
        var result = new MessagingHarness
        {
            Services = services.BuildServiceProvider(), ConnectionString = connectionString, Namespace = messagingNamespace,
            ReadinessPath = readinessPath, Probe = actualProbe
        };
        if (startConsumer)
        {
            result._worker = (NotificationsWorker)result.Services.GetServices<IHostedService>().Single();
            await result._worker.StartAsync(default);
            await result.WaitUntilAsync(() => Task.FromResult(File.Exists(readinessPath)));
        }
        return result;
    }

    public async Task<IChannel> ChannelAsync() => await (await Connection.GetConnectionAsync()).CreateChannelAsync();

    public async Task WaitUntilAsync(Func<Task<bool>> predicate)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(25));
        while (!await predicate())
        {
            if (_worker?.ExecuteTask is { IsFaulted: true } task) await task;
            await Task.Delay(100, timeout.Token);
        }
    }

    public async Task<BasicGetResult> ReadAsync(string queue)
    {
        await using var channel = await ChannelAsync();
        BasicGetResult? result = null;
        await WaitUntilAsync(async () => (result = await channel.BasicGetAsync(queue, autoAck: true)) is not null);
        return result!;
    }

    public async Task<int> NotificationCountAsync()
    {
        await using var database = Context(ConnectionString);
        return await database.Notifications.CountAsync();
    }

    public async ValueTask DisposeAsync()
    {
        if (_worker is not null)
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            await _worker.StopAsync(timeout.Token);
        }
        await Services.DisposeAsync();
        File.Delete(ReadinessPath);
    }

    public static TransportMessage Message(OrderCreated integrationEvent) => new(integrationEvent.EventId.ToString("D"),
        Guid.NewGuid().ToString("N"), OrderCreated.EventType, OrderCreated.Version, EventJson.Serialize(integrationEvent));
}
