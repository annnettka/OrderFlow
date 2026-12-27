using System.Xml.Linq;

namespace OrderFlow.UnitTests;

public sealed class ArchitectureTests
{
    [Fact]
    public void ProductionProjectReferencesRespectLayerBoundaries()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "OrderFlow.slnx")))
        {
            directory = directory.Parent;
        }

        Assert.NotNull(directory);
        var allowedReferences = new Dictionary<string, string[]>
        {
            ["OrderFlow.Orders.Domain"] = [],
            ["OrderFlow.Orders.Application"] = ["OrderFlow.Orders.Domain"],
            ["OrderFlow.Contracts"] = [],
            ["OrderFlow.Messaging"] = ["OrderFlow.Contracts"],
            ["OrderFlow.Orders.Infrastructure"] = ["OrderFlow.Orders.Application", "OrderFlow.Contracts", "OrderFlow.Messaging"],
            ["OrderFlow.Orders.Api"] = ["OrderFlow.Orders.Application", "OrderFlow.Orders.Infrastructure"],
            ["OrderFlow.Notifications.Worker"] = ["OrderFlow.Contracts", "OrderFlow.Messaging"]
        };

        foreach (var (name, expected) in allowedReferences)
        {
            var project = XDocument.Load(Path.Combine(directory.FullName, "src", name, $"{name}.csproj"));
            var actual = project.Descendants("ProjectReference")
                .Select(reference => Path.GetFileNameWithoutExtension(reference.Attribute("Include")!.Value.Replace('/', Path.DirectorySeparatorChar)))
                .Order().ToArray();
            Assert.Equal(expected.Order(), actual);

            if (name is "OrderFlow.Orders.Domain" or "OrderFlow.Contracts")
            {
                Assert.Empty(project.Descendants("PackageReference"));
            }
        }
    }
}
