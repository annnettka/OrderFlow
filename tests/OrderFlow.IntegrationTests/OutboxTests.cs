using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;
using OrderFlow.Orders.Domain.Entities;
using OrderFlow.Orders.Infrastructure.Outbox;
using OrderFlow.Orders.Infrastructure.Persistence;

namespace OrderFlow.IntegrationTests;

[Collection("MVP infrastructure")]
public sealed class OutboxTests(MvpFixture fixture)
{
    [DockerFact]
    public async Task CreatedOrderAndVersionedEventCommitTogether()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var database = MvpFixture.OrdersContext(connectionString);
        var order = Order.Create("Private customer name", 42.25m, "USD", DateTime.UtcNow);
        var correlationId = Guid.NewGuid().ToString("N");
        await new OrderStore(database).SaveCreatedOrderAsync(order, correlationId, default);
        var message = await database.OutboxMessages.AsNoTracking().SingleAsync();
        var integrationEvent = EventJson.Deserialize(System.Text.Encoding.UTF8.GetBytes(message.Payload), message.EventType, message.EventVersion, message.Id.ToString());
        Assert.Equal(order.Id, integrationEvent.OrderId);
        Assert.Equal(correlationId, message.CorrelationId);
        Assert.Null(message.ProcessedAtUtc);
        Assert.DoesNotContain(order.CustomerName, message.Payload);
    }

    [DockerFact]
    public async Task FailedOutboxInsertRollsBackTheOrderInsert()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using (var database = MvpFixture.OrdersContext(connectionString))
        {
            await database.Database.ExecuteSqlRawAsync("ALTER TABLE dbo.OutboxMessages ADD CONSTRAINT CK_Test_RejectEvent CHECK ([EventType] <> 'orders.order-created.v1')");
            await Assert.ThrowsAsync<DbUpdateException>(() => new OrderStore(database).SaveCreatedOrderAsync(
                Order.Create("Atomic test", 1, "USD", DateTime.UtcNow), Guid.NewGuid().ToString("N"), default));
        }
        await using var verification = MvpFixture.OrdersContext(connectionString);
        Assert.Empty(await verification.Orders.ToListAsync());
        Assert.Empty(await verification.OutboxMessages.ToListAsync());
    }

    [DockerFact]
    public async Task DispatcherPublishesPersistentMessageAndMarksItOnlyAfterConfirmation()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var messaging = await MessagingHarness.CreateAsync(fixture, startConsumer: false);
        await using var database = MvpFixture.OrdersContext(connectionString);
        await SeedAsync(database);
        Assert.Equal(1, await Dispatcher(database, messaging.Publisher).DispatchBatchAsync(default));
        var message = await database.OutboxMessages.AsNoTracking().SingleAsync();
        Assert.NotNull(message.ProcessedAtUtc);
        Assert.Null(message.LockId);
        var delivered = await messaging.ReadAsync(messaging.Topology.NotificationQueue);
        Assert.True(delivered.BasicProperties.Persistent);
        Assert.Equal(message.Id.ToString("D"), delivered.BasicProperties.MessageId);
        Assert.Equal(message.CorrelationId, delivered.BasicProperties.CorrelationId);
        Assert.Equal(OrderCreated.EventType, delivered.BasicProperties.Type);
    }

    [DockerFact]
    public async Task FailedPublicationBacksOffAndStopsAtConfiguredAttemptLimit()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var database = MvpFixture.OrdersContext(connectionString);
        await SeedAsync(database);
        var clock = new ControlledClock(DateTimeOffset.UtcNow.AddSeconds(1));
        var publisher = new FailingPublisher();
        var dispatcher = Dispatcher(database, publisher, new OutboxOptions { MaxAttempts = 2, BaseRetrySeconds = 1 }, clock);
        Assert.Equal(0, await dispatcher.DispatchBatchAsync(default));
        var failed = await database.OutboxMessages.AsNoTracking().SingleAsync();
        Assert.Equal(1, failed.AttemptCount);
        Assert.Equal("IOException", failed.LastError);
        Assert.True(failed.NextAttemptAtUtc > clock.GetUtcNow().UtcDateTime);
        Assert.Null(failed.ProcessedAtUtc);
        await dispatcher.DispatchBatchAsync(default);
        Assert.Equal(1, publisher.Calls);
        clock.Advance(TimeSpan.FromSeconds(2));
        await dispatcher.DispatchBatchAsync(default);
        clock.Advance(TimeSpan.FromDays(1));
        await dispatcher.DispatchBatchAsync(default);
        Assert.Equal(2, publisher.Calls);
        Assert.Equal(2, (await database.OutboxMessages.AsNoTracking().SingleAsync()).AttemptCount);
    }

    [DockerFact]
    public async Task LeasesExcludeConcurrentDispatchersAndExpiredClaimsRecover()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var first = MvpFixture.OrdersContext(connectionString);
        await using var second = MvpFixture.OrdersContext(connectionString);
        await SeedAsync(first);
        var publisher = new BlockingPublisher();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        var initial = Dispatcher(first, publisher).DispatchBatchAsync(timeout.Token);
        try
        {
            await publisher.Entered.Task.WaitAsync(timeout.Token);
            Assert.Equal(0, await Dispatcher(second, publisher).DispatchBatchAsync(timeout.Token));
            Assert.Equal(1, publisher.Calls);
        }
        finally { publisher.Release.TrySetResult(); }
        Assert.Equal(1, await initial);
        await SeedAsync(second);
        await second.OutboxMessages.Where(message => message.ProcessedAtUtc == null).ExecuteUpdateAsync(update => update
            .SetProperty(message => message.LockId, Guid.NewGuid())
            .SetProperty(message => message.LockedUntilUtc, DateTime.UtcNow.AddMinutes(-1)));
        Assert.Equal(1, await Dispatcher(second, publisher).DispatchBatchAsync(timeout.Token));
    }

    [DockerFact]
    public async Task InterruptionAfterConfirmedPublicationRedeliversWithoutDuplicateNotification()
    {
        var connectionString = await fixture.CreateOrdersDatabaseAsync();
        await using var messaging = await MessagingHarness.CreateAsync(fixture);
        await using var database = MvpFixture.OrdersContext(connectionString);
        await SeedAsync(database);
        var clock = new ControlledClock(DateTimeOffset.UtcNow.AddSeconds(1));
        var publisher = new InterruptAfterConfirmation(messaging.Publisher);
        var dispatcher = Dispatcher(database, publisher, clock: clock);
        Assert.Equal(0, await dispatcher.DispatchBatchAsync(default));
        await messaging.WaitUntilAsync(() => Task.FromResult(messaging.Probe.Completed == 1));
        Assert.Null((await database.OutboxMessages.AsNoTracking().SingleAsync()).ProcessedAtUtc);
        clock.Advance(TimeSpan.FromSeconds(3));
        Assert.Equal(1, await dispatcher.DispatchBatchAsync(default));
        await messaging.WaitUntilAsync(() => Task.FromResult(messaging.Probe.Completed == 2));
        Assert.Equal(1, await messaging.NotificationCountAsync());
        Assert.NotNull((await database.OutboxMessages.AsNoTracking().SingleAsync()).ProcessedAtUtc);
    }

    private static Task SeedAsync(OrdersDbContext database) => new OrderStore(database).SaveCreatedOrderAsync(
        Order.Create("Outbox test", 5.25m, "USD", DateTime.UtcNow), Guid.NewGuid().ToString("N"), default);

    private static OutboxDispatcher Dispatcher(OrdersDbContext context, IMessagePublisher publisher, OutboxOptions? options = null, TimeProvider? clock = null) =>
        new(context, publisher, Options.Create(options ?? new OutboxOptions()), clock ?? TimeProvider.System, NullLogger<OutboxDispatcher>.Instance);

    private sealed class ControlledClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan amount) => _now += amount;
    }

    private sealed class FailingPublisher : IMessagePublisher
    {
        public int Calls { get; private set; }
        public Task PublishAsync(TransportMessage message, CancellationToken cancellationToken)
        {
            Calls++;
            throw new IOException("sensitive-test-detail");
        }
    }

    private sealed class BlockingPublisher : IMessagePublisher
    {
        public int Calls { get; private set; }
        public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public async Task PublishAsync(TransportMessage message, CancellationToken cancellationToken)
        {
            Calls++;
            Entered.TrySetResult();
            await Release.Task.WaitAsync(cancellationToken);
        }
    }

    private sealed class InterruptAfterConfirmation(IMessagePublisher publisher) : IMessagePublisher
    {
        private bool _interrupted;
        public async Task PublishAsync(TransportMessage message, CancellationToken cancellationToken)
        {
            await publisher.PublishAsync(message, cancellationToken);
            if (_interrupted) return;
            _interrupted = true;
            throw new IOException("test-only interruption before marking SQL outbox processed");
        }
    }
}
