using Microsoft.Extensions.Diagnostics.HealthChecks;
using OrderFlow.Messaging;

namespace OrderFlow.Orders.Api.Health;

public sealed class RabbitMqHealthCheck(RabbitMqConnection connection) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        var brokerConnection = await connection.GetConnectionAsync(cancellationToken);
        return brokerConnection.IsOpen ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy();
    }
}
