using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OrderFlow.Messaging;
using OrderFlow.Orders.Infrastructure.Persistence;

namespace OrderFlow.Orders.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Orders");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("ConnectionStrings:Orders must be configured using user secrets or environment variables.");
        }

        services.AddDbContext<OrdersDbContext>(options => options.UseSqlServer(connectionString,
            sql => sql.EnableRetryOnFailure(3)));
        services.AddRabbitMq(configuration);
        return services;
    }
}
