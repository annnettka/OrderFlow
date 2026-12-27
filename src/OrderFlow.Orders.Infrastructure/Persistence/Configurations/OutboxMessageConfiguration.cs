using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OrderFlow.Orders.Infrastructure.Outbox;

namespace OrderFlow.Orders.Infrastructure.Persistence.Configurations;

public sealed class OutboxMessageConfiguration : IEntityTypeConfiguration<OutboxMessage>
{
    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.ToTable("OutboxMessages", "dbo", table =>
        {
            table.HasCheckConstraint("CK_OutboxMessages_AttemptCount", "[AttemptCount] >= 0");
            table.HasCheckConstraint("CK_OutboxMessages_EventVersion", "[EventVersion] > 0");
            table.HasCheckConstraint("CK_OutboxMessages_Lease", "([LockId] IS NULL AND [LockedUntilUtc] IS NULL) OR ([LockId] IS NOT NULL AND [LockedUntilUtc] IS NOT NULL)");
        });
        builder.HasKey(message => message.Id);
        builder.Property(message => message.Id).ValueGeneratedNever();
        builder.Property(message => message.EventType).HasMaxLength(128).IsUnicode(false).IsRequired();
        builder.Property(message => message.Payload).IsRequired();
        builder.Property(message => message.CorrelationId).HasMaxLength(128).IsUnicode(false).IsRequired();
        builder.Property(message => message.LastError).HasMaxLength(512);
        builder.Property(message => message.CreatedAtUtc).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(message => message.NextAttemptAtUtc).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(message => message.ProcessedAtUtc).HasConversion(value => value, value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : value);
        builder.Property(message => message.LockedUntilUtc).HasConversion(value => value, value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : value);
        builder.HasIndex(message => new { message.NextAttemptAtUtc, message.CreatedAtUtc, message.Id })
            .HasFilter("[ProcessedAtUtc] IS NULL")
            .IncludeProperties(message => new { message.AttemptCount, message.LockedUntilUtc });
    }
}
