namespace OrderFlow.IntegrationTests;

public sealed class DockerFactAttribute : FactAttribute
{
    public DockerFactAttribute()
    {
        if (Environment.GetEnvironmentVariable("ORDERFLOW_RUN_CONTAINER_TESTS") != "1")
        {
            Skip = "Set ORDERFLOW_RUN_CONTAINER_TESTS=1 and start Docker to run infrastructure smoke tests.";
        }
    }
}
