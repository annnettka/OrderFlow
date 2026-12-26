using OrderFlow.Messaging;

namespace OrderFlow.Notifications.Worker;

public sealed class NotificationsWorker(RabbitMqConnection connection, ILogger<NotificationsWorker> logger) : BackgroundService
{
    private readonly string _readinessPath = Path.Combine(Path.GetTempPath(), "orderflow-notifications.ready");

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            File.Delete(_readinessPath);
            var brokerConnection = await connection.GetConnectionAsync(stoppingToken);
            logger.LogInformation("Notifications worker connected; no consumers are registered yet");
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(10));
            do
            {
                if (brokerConnection.IsOpen)
                {
                    await File.WriteAllTextAsync(_readinessPath, "ready", stoppingToken);
                }
                else
                {
                    File.Delete(_readinessPath);
                }
            } while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal host shutdown; the DI container disposes the shared connection afterward.
        }
        finally
        {
            File.Delete(_readinessPath);
            logger.LogInformation("Notifications worker stopped");
        }
    }
}
