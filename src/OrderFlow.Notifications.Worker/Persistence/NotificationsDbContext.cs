using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace OrderFlow.Notifications.Worker.Persistence;

public sealed class NotificationsDbContext(DbContextOptions<NotificationsDbContext> options) : DbContext(options)
{
    public DbSet<NotificationRecord> Notifications => Set<NotificationRecord>();
    protected override void OnModelCreating(ModelBuilder modelBuilder) => modelBuilder.ApplyConfiguration(new NotificationRecordConfiguration());
}

public sealed class NotificationRecordConfiguration : IEntityTypeConfiguration<NotificationRecord>
{
    public void Configure(EntityTypeBuilder<NotificationRecord> builder)
    {
        builder.ToTable("Notifications", "dbo", table =>
        {
            table.HasCheckConstraint("CK_Notifications_TotalAmount", "[TotalAmount] > 0");
            table.HasCheckConstraint("CK_Notifications_Currency", "LEN([Currency]) = 3 AND [Currency] COLLATE Latin1_General_100_BIN2 NOT LIKE '%[^A-Z]%'");
            table.HasCheckConstraint("CK_Notifications_Simulated", "[DeliveryMode] = 'Simulated' AND [Result] = 'Recorded'");
        });
        builder.HasKey(record => record.EventId);
        builder.Property(record => record.EventId).ValueGeneratedNever();
        builder.Property(record => record.TotalAmount).HasPrecision(18, 2);
        builder.Property(record => record.Currency).HasColumnType("char(3)").IsUnicode(false).IsRequired();
        builder.Property(record => record.CorrelationId).HasMaxLength(128).IsUnicode(false).IsRequired();
        builder.Property(record => record.DeliveryMode).HasMaxLength(24).IsUnicode(false).IsRequired();
        builder.Property(record => record.Result).HasMaxLength(24).IsUnicode(false).IsRequired();
        builder.Property(record => record.RecordedAtUtc).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(record => record.EventOccurredAtUtc).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.HasIndex(record => record.OrderId);
        builder.HasIndex(record => record.RecordedAtUtc).IsDescending();
    }
}
