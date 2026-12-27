using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace OrderFlow.Messaging;

public static class DependencyInjection
{
    public static IServiceCollection AddRabbitMq(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<RabbitMqOptions>()
            .Bind(configuration.GetSection(RabbitMqOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<RabbitMqConnection>();
        services.AddOptions<MessagingOptions>()
            .Bind(configuration.GetSection(MessagingOptions.SectionName))
            .PostConfigure(value => value.RetryDelaysSeconds = configuration.GetSection("Messaging:RetryDelaysSeconds").Get<int[]>() ?? [5, 30, 120])
            .ValidateDataAnnotations()
            .Validate(value => value.RetryDelaysSeconds is { Length: > 0 and <= 5 } delays &&
                delays.All(delay => delay is >= 1 and <= 3600), "Configure one to five retry delays between 1 and 3600 seconds.")
            .ValidateOnStart();
        services.AddSingleton<RabbitMqTopology>();
        services.AddSingleton<IMessagePublisher, RabbitMqPublisher>();
        return services;
    }
}
