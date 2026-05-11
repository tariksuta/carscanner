using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CarScanner.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddVehicleImportJobs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "VehicleImportJobs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SourceUrl = table.Column<string>(type: "nvarchar(2048)", maxLength: 2048, nullable: false),
                    Status = table.Column<int>(type: "int", nullable: false),
                    EstimatedCost = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: true),
                    EstimatedItemCount = table.Column<int>(type: "int", nullable: true),
                    ReservationId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    FailureReason = table.Column<string>(type: "nvarchar(1024)", maxLength: 1024, nullable: true),
                    CompletedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false),
                    CreatedBy = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CreatedOnUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ModifiedBy = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ModifiedOnUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedBy = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    DeletedOnUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VehicleImportJobs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "VehicleImportItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    JobId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SourceUrl = table.Column<string>(type: "nvarchar(2048)", maxLength: 2048, nullable: false),
                    Status = table.Column<int>(type: "int", nullable: false),
                    RawExtractedJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EditedJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedVehicleId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ItemCost = table.Column<decimal>(type: "decimal(18,4)", precision: 18, scale: 4, nullable: true),
                    FailureReason = table.Column<string>(type: "nvarchar(1024)", maxLength: 1024, nullable: true),
                    ExtractionAttempts = table.Column<int>(type: "int", nullable: false),
                    ExtractedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CommittedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VehicleImportItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_VehicleImportItems_VehicleImportJobs_JobId",
                        column: x => x.JobId,
                        principalTable: "VehicleImportJobs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_VehicleImportItems_JobId",
                table: "VehicleImportItems",
                column: "JobId");

            migrationBuilder.CreateIndex(
                name: "IX_VehicleImportItems_Status",
                table: "VehicleImportItems",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_VehicleImportJobs_Status",
                table: "VehicleImportJobs",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_VehicleImportJobs_TenantId",
                table: "VehicleImportJobs",
                column: "TenantId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "VehicleImportItems");

            migrationBuilder.DropTable(
                name: "VehicleImportJobs");
        }
    }
}
