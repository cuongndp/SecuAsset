using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class RefineAssetLifecycleTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "MaintenanceRecords",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "SCHEDULED",
                oldClrType: typeof(byte),
                oldType: "tinyint");

            migrationBuilder.AddColumn<string>(
                name: "RecordCode",
                table: "MaintenanceRecords",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RepairRequestId",
                table: "MaintenanceRecords",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RepairRequestId",
                table: "Attachments",
                type: "int",
                nullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "NewStatusId",
                table: "AssetStatusHistories",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<string>(
                name: "ActorName",
                table: "AssetStatusHistories",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EventType",
                table: "AssetStatusHistories",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "UPDATE");

            migrationBuilder.AddColumn<string>(
                name: "Tone",
                table: "AssetStatuses",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "slate");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceRecords_RecordCode",
                table: "MaintenanceRecords",
                column: "RecordCode",
                unique: true,
                filter: "[RecordCode] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceRecords_RepairRequestId",
                table: "MaintenanceRecords",
                column: "RepairRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_Attachments_RepairRequestId",
                table: "Attachments",
                column: "RepairRequestId");

            migrationBuilder.AddForeignKey(
                name: "FK_Attachments_RepairRequests_RepairRequestId",
                table: "Attachments",
                column: "RepairRequestId",
                principalTable: "RepairRequests",
                principalColumn: "RequestId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MaintenanceRecords_RepairRequests_RepairRequestId",
                table: "MaintenanceRecords",
                column: "RepairRequestId",
                principalTable: "RepairRequests",
                principalColumn: "RequestId",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql(@"
UPDATE AssetStatuses SET Tone = 'blue'    WHERE StatusCode = 'IN_USE';
UPDATE AssetStatuses SET Tone = 'emerald' WHERE StatusCode = 'IN_STOCK';
UPDATE AssetStatuses SET Tone = 'amber'   WHERE StatusCode = 'MAINTENANCE';
UPDATE AssetStatuses SET Tone = 'red'     WHERE StatusCode = 'BROKEN';
UPDATE AssetStatuses SET Tone = 'slate'   WHERE StatusCode = 'DISPOSED';
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Attachments_RepairRequests_RepairRequestId",
                table: "Attachments");

            migrationBuilder.DropForeignKey(
                name: "FK_MaintenanceRecords_RepairRequests_RepairRequestId",
                table: "MaintenanceRecords");

            migrationBuilder.DropIndex(
                name: "IX_MaintenanceRecords_RecordCode",
                table: "MaintenanceRecords");

            migrationBuilder.DropIndex(
                name: "IX_MaintenanceRecords_RepairRequestId",
                table: "MaintenanceRecords");

            migrationBuilder.DropIndex(
                name: "IX_Attachments_RepairRequestId",
                table: "Attachments");

            migrationBuilder.DropColumn(
                name: "RecordCode",
                table: "MaintenanceRecords");

            migrationBuilder.DropColumn(
                name: "RepairRequestId",
                table: "MaintenanceRecords");

            migrationBuilder.DropColumn(
                name: "RepairRequestId",
                table: "Attachments");

            migrationBuilder.DropColumn(
                name: "ActorName",
                table: "AssetStatusHistories");

            migrationBuilder.DropColumn(
                name: "EventType",
                table: "AssetStatusHistories");

            migrationBuilder.DropColumn(
                name: "Tone",
                table: "AssetStatuses");

            migrationBuilder.AlterColumn<byte>(
                name: "Status",
                table: "MaintenanceRecords",
                type: "tinyint",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(30)",
                oldMaxLength: 30,
                oldDefaultValue: "SCHEDULED");

            migrationBuilder.AlterColumn<int>(
                name: "NewStatusId",
                table: "AssetStatusHistories",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);
        }
    }
}
