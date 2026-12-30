using CarScanner.Domain.Aggregates.VehicleImportAggregate;
using CarScanner.Domain.Aggregates.VehicleImportAggregate.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CarScanner.Persistence.Configurations;

public sealed class VehicleImportJobConfiguration : IEntityTypeConfiguration<VehicleImportJob>
{
    public void Configure(EntityTypeBuilder<VehicleImportJob> builder)
    {
        builder.ToTable("VehicleImportJobs");

        builder.HasKey(j => j.Id);

        builder.Property(j => j.TenantId).IsRequired();
        builder.HasIndex(j => j.TenantId);

        builder.Property(j => j.SourceUrl)
            .HasMaxLength(VehicleImportJob.MaxSourceUrlLength)
            .IsRequired();

        builder.Property(j => j.Status)
            .IsRequired();
        builder.HasIndex(j => j.Status);

        builder.Property(j => j.EstimatedCost).HasPrecision(18, 4);
        builder.Property(j => j.EstimatedItemCount);
        builder.Property(j => j.ReservationId);

        builder.Property(j => j.FailureReason)
            .HasMaxLength(VehicleImportJob.MaxFailureReasonLength);

        builder.Property(j => j.CompletedAtUtc);

        builder.Property(j => j.RowVersion).IsRowVersion();

        builder.HasMany(j => j.Items)
            .WithOne()
            .HasForeignKey(i => i.JobId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(j => j.Items)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleImportItemConfiguration : IEntityTypeConfiguration<VehicleImportItem>
{
    public void Configure(EntityTypeBuilder<VehicleImportItem> builder)
    {
        builder.ToTable("VehicleImportItems");

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).ValueGeneratedNever();

        builder.Property(i => i.JobId).IsRequired();
        builder.HasIndex(i => i.JobId);

        builder.Property(i => i.SourceUrl)
            .HasMaxLength(VehicleImportJob.MaxSourceUrlLength)
            .IsRequired();

        builder.Property(i => i.Status).IsRequired();
        builder.HasIndex(i => i.Status);

        builder.Property(i => i.RawExtractedJson).HasColumnType("nvarchar(max)");
        builder.Property(i => i.EditedJson).HasColumnType("nvarchar(max)");

        builder.Property(i => i.CreatedVehicleId);
        builder.Property(i => i.ItemCost).HasPrecision(18, 4);

        builder.Property(i => i.FailureReason)
            .HasMaxLength(VehicleImportJob.MaxFailureReasonLength);

        builder.Property(i => i.ExtractionAttempts).IsRequired();
        builder.Property(i => i.ExtractedAtUtc);
        builder.Property(i => i.CommittedAtUtc);

        builder.Ignore(i => i.RowVersion);
        builder.Ignore(i => i.EffectiveJson);
    }
}
