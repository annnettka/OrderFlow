using Microsoft.EntityFrameworkCore;
using OrderFlow.Notifications.Worker.Persistence;

namespace OrderFlow.Notifications.Worker;

public static class WorkerProgram
{
    public static async Task Main(string[] args)
    {
        var migrate = args.Contains("--migrate", StringComparer.Ordinal);
        var builder = Host.CreateApplicationBuilder(args.Where(argument => argument != "--migrate").ToArray());
        builder.Logging.ClearProviders();
        builder.Logging.AddJsonConsole(options =>
        {
            options.IncludeScopes = true;
            options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
            options.UseUtcTimestamp = true;
        });
        builder.Services.AddNotifications(builder.Configuration);
        builder.Services.Configure<HostOptions>(options => options.ShutdownTimeout = TimeSpan.FromSeconds(30));
        using var host = builder.Build();
        if (migrate)
        {
            await using var scope = host.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<NotificationsDbContext>().Database.MigrateAsync();
            host.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Migrations").LogInformation("Notifications database migrations applied");
            return;
        }
        await host.RunAsync();
    }
}
