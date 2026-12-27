using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OrderFlow.Orders.Domain.Entities;

namespace OrderFlow.Orders.Infrastructure.Persistence.Configurations;

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("Orders", "dbo", table =>
        {
            table.HasCheckConstraint("CK_Orders_CustomerName", "LEN(LTRIM(RTRIM([CustomerName]))) > 0");
            table.HasCheckConstraint("CK_Orders_TotalAmount", "[TotalAmount] > 0");
            table.HasCheckConstraint("CK_Orders_Currency", "LEN([Currency]) = 3 AND [Currency] COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^A-Z]%'");
            table.HasCheckConstraint("CK_Orders_Status", "[Status] IN ('Pending', 'Processing', 'Completed', 'Cancelled')");
            table.HasCheckConstraint("CK_Orders_UpdatedAtUtc", "[UpdatedAtUtc] IS NULL OR [UpdatedAtUtc] >= [CreatedAtUtc]");
        });

        builder.HasKey(order => order.Id);
        builder.Property(order => order.Id).ValueGeneratedNever();
        builder.Property(order => order.CustomerName).HasMaxLength(Order.CustomerNameMaxLength).IsRequired();
        builder.Property(order => order.TotalAmount).HasPrecision(18, 2);
        builder.Property(order => order.Currency).HasColumnType("char(3)").IsUnicode(false).IsRequired();
        builder.Property(order => order.Status).HasConversion<string>().HasMaxLength(24).IsUnicode(false).IsRequired();
        builder.Property(order => order.CreatedAtUtc)
            .HasColumnType("datetime2(7)")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(order => order.UpdatedAtUtc)
            .HasColumnType("datetime2(7)")
            .HasConversion(value => value, value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : value);
        builder.HasIndex(order => new { order.CreatedAtUtc, order.Id }).IsDescending(true, false)
            .IncludeProperties(order => new { order.CustomerName, order.TotalAmount, order.Currency, order.Status, order.UpdatedAtUtc });
        builder.HasIndex(order => new { order.Status, order.CreatedAtUtc, order.Id }).IsDescending(false, true, false)
            .IncludeProperties(order => new { order.CustomerName, order.TotalAmount, order.Currency, order.UpdatedAtUtc });
    }
}
