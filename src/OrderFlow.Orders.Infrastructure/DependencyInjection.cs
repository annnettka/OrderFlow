using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OrderFlow.Messaging;
using OrderFlow.Orders.Application.Orders;
using OrderFlow.Orders.Infrastructure.Persistence;
using OrderFlow.Orders.Infrastructure.Outbox;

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
        services.AddScoped<OrderStore>();
        services.AddScoped<IOrderWriter>(provider => provider.GetRequiredService<OrderStore>());
        services.AddScoped<IOrderReadStore>(provider => provider.GetRequiredService<OrderStore>());
        services.AddOptions<OutboxOptions>().Bind(configuration.GetSection(OutboxOptions.SectionName))
            .ValidateDataAnnotations()
            .Validate(value => value.MaxRetrySeconds >= value.BaseRetrySeconds, "Maximum retry delay must cover the base delay.")
            .ValidateOnStart();
        services.AddScoped<OutboxDispatcher>();
        services.AddHostedService<OutboxBackgroundService>();
        return services;
    }
}
