using Microsoft.EntityFrameworkCore;
using OrderFlow.Messaging;
using OrderFlow.Notifications.Worker.Persistence;
using OrderFlow.Notifications.Worker.Processing;

namespace OrderFlow.Notifications.Worker;

public static class DependencyInjection
{
    public static IServiceCollection AddNotifications(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Notifications");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:Notifications must be configured for the worker's own database.");
        services.AddDbContext<NotificationsDbContext>(options => options.UseSqlServer(connectionString,
            sql => sql.EnableRetryOnFailure(3).CommandTimeout(10)));
        services.AddSingleton(TimeProvider.System);
        services.AddRabbitMq(configuration);
        services.AddScoped<INotificationProcessor, NotificationProcessor>();
        services.AddOptions<NotificationsOptions>().Bind(configuration.GetSection("Notifications")).ValidateDataAnnotations().ValidateOnStart();
        services.AddHostedService<NotificationsWorker>();
        return services;
    }
}
