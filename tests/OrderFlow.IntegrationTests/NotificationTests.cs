using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OrderFlow.Contracts.Orders;
using OrderFlow.Messaging;
using RabbitMQ.Client.Exceptions;
using OrderFlow.Notifications.Worker.Processing;

namespace OrderFlow.IntegrationTests;

[Collection("MVP infrastructure")]
public sealed class NotificationTests(MvpFixture fixture)
{
    private static OrderCreated Event() => new(Guid.NewGuid(), Guid.NewGuid(), 25.50m, "USD", DateTime.UtcNow);

    [DockerFact]
    public async Task DuplicateDeliveryAndWorkerRestartProduceOnlyOneDurableSimulatedNotification()
    {
        var integrationEvent = Event();
        var message = MessagingHarness.Message(integrationEvent);
        string database;
        string messagingNamespace;
        await using (var first = await MessagingHarness.CreateAsync(fixture))
        {
            database = first.ConnectionString;
            messagingNamespace = first.Namespace;
            await first.Publisher.PublishAsync(message, default);
            await first.Publisher.PublishAsync(message, default);
            await first.WaitUntilAsync(() => Task.FromResult(first.Probe.Completed == 2));
            Assert.Equal(1, await first.NotificationCountAsync());
        }
        await using var restarted = await MessagingHarness.CreateAsync(fixture, connectionString: database, messagingNamespace: messagingNamespace);
        await restarted.Publisher.PublishAsync(message, default);
        await restarted.WaitUntilAsync(() => Task.FromResult(restarted.Probe.Completed == 1));
        await using var context = MessagingHarness.Context(database);
        var record = await context.Notifications.SingleAsync();
        Assert.Equal(integrationEvent.EventId, record.EventId);
        Assert.Equal("Simulated", record.DeliveryMode);
        Assert.Equal("Recorded", record.Result);
    }

    [DockerFact]
    public async Task TransientFailureRetriesAfterDelayAndThenRecordsTheNotification()
    {
        var probe = new ProcessingProbe { FailuresBeforeSuccess = 1 };
        await using var messaging = await MessagingHarness.CreateAsync(fixture, probe);
        await messaging.Publisher.PublishAsync(MessagingHarness.Message(Event()), default);
        await messaging.WaitUntilAsync(() => Task.FromResult(probe.Completed == 1));
        Assert.Equal(2, probe.Calls);
        Assert.Equal(1, await messaging.NotificationCountAsync());
        var calls = probe.CallTimes.ToArray();
        Assert.True(calls[1] - calls[0] >= TimeSpan.FromMilliseconds(750));
    }

    [DockerFact]
    public async Task ExhaustedRetriesGoToDeadLetterQueueWithOriginalIdentityAndDiagnostics()
    {
        var probe = new ProcessingProbe { AlwaysFail = true };
        await using var messaging = await MessagingHarness.CreateAsync(fixture, probe);
        var message = MessagingHarness.Message(Event());
        await messaging.Publisher.PublishAsync(message, default);
        var deadLetter = await messaging.ReadAsync(messaging.Topology.DeadLetterQueue);
        Assert.Equal(3, probe.Calls);
        Assert.Equal(0, await messaging.NotificationCountAsync());
        Assert.Equal(message.MessageId, deadLetter.BasicProperties.MessageId);
        Assert.Equal(message.CorrelationId, deadLetter.BasicProperties.CorrelationId);
        Assert.Equal(message.Body.ToArray(), deadLetter.Body.ToArray());
        Assert.Equal("IOException", Encoding.UTF8.GetString((byte[])deadLetter.BasicProperties.Headers!["x-orderflow-failure"]!));
        Assert.Equal(2, deadLetter.BasicProperties.Headers["x-orderflow-attempt"]);
    }

    [DockerFact]
    public async Task MalformedUnsupportedAndInvalidEventsAreDeadLetteredWithoutProcessing()
    {
        await using var messaging = await MessagingHarness.CreateAsync(fixture);
        var valid = MessagingHarness.Message(Event());
        var invalid = Event() with { TotalAmount = -1 };
        foreach (var message in new[]
        {
            valid with { Body = Encoding.UTF8.GetBytes("{") },
            valid with { MessageId = Guid.NewGuid().ToString(), EventVersion = 2 },
            MessagingHarness.Message(invalid)
        })
        {
            await messaging.Publisher.PublishAsync(message, default);
            var failed = await messaging.ReadAsync(messaging.Topology.DeadLetterQueue);
            Assert.Equal(message.MessageId, failed.BasicProperties.MessageId);
            Assert.Equal(message.Body.ToArray(), failed.Body.ToArray());
            Assert.True(failed.BasicProperties.Headers!.ContainsKey("x-orderflow-failure"));
        }
        Assert.Equal(0, messaging.Probe.Calls);
        Assert.Equal(0, await messaging.NotificationCountAsync());
    }

    [DockerFact]
    public async Task MandatoryUnroutablePublicationFailsInsteadOfSilentlySucceeding()
    {
        await using var messaging = await MessagingHarness.CreateAsync(fixture, startConsumer: false);
        var message = MessagingHarness.Message(Event()) with { EventType = "unsupported.unbound.v42" };
        await Assert.ThrowsAsync<PublishReturnException>(() => messaging.Publisher.PublishAsync(message, default));
    }

    [DockerFact]
    public async Task ConcurrentProcessorsShareOneDurableIdempotencyRecord()
    {
        await using var messaging = await MessagingHarness.CreateAsync(fixture, startConsumer: false);
        await using var first = messaging.Services.CreateAsyncScope();
        await using var second = messaging.Services.CreateAsyncScope();
        var integrationEvent = Event();
        var correlationId = Guid.NewGuid().ToString("N");
        var outcomes = await Task.WhenAll(
            first.ServiceProvider.GetRequiredService<NotificationProcessor>().ProcessAsync(integrationEvent, correlationId, default),
            second.ServiceProvider.GetRequiredService<NotificationProcessor>().ProcessAsync(integrationEvent, correlationId, default));
        Assert.Contains(true, outcomes);
        Assert.Contains(false, outcomes);
        Assert.Equal(1, await messaging.NotificationCountAsync());
    }

    [DockerFact]
    public async Task ConflictingEventIdentityIsDeadLetteredWithoutChangingTheRecordedNotification()
    {
        await using var messaging = await MessagingHarness.CreateAsync(fixture);
        var original = Event();
        await messaging.Publisher.PublishAsync(MessagingHarness.Message(original), default);
        await messaging.WaitUntilAsync(() => Task.FromResult(messaging.Probe.Completed == 1));
        await messaging.Publisher.PublishAsync(MessagingHarness.Message(original with { OrderId = Guid.NewGuid() }), default);
        var failed = await messaging.ReadAsync(messaging.Topology.DeadLetterQueue);
        Assert.Equal("conflicting_event_id", Encoding.UTF8.GetString((byte[])failed.BasicProperties.Headers!["x-orderflow-failure"]!));
        await using var database = MessagingHarness.Context(messaging.ConnectionString);
        Assert.Equal(original.OrderId, (await database.Notifications.SingleAsync()).OrderId);
    }
}
