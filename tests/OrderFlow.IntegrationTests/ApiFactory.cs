using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace OrderFlow.IntegrationTests;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("Outbox:Enabled", "false");
        builder.UseSetting("ConnectionStrings:Orders", "Server=localhost,1;Database=OrderFlowTests;Integrated Security=true;Connect Timeout=1");
        builder.UseSetting("RabbitMq:UserName", "test-user");
        builder.UseSetting("RabbitMq:Password", "test-only-not-a-credential");
        builder.ConfigureServices(services => services.AddControllers().AddApplicationPart(typeof(TestErrorsController).Assembly));
    }
}
