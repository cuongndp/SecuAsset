namespace backend.Dtos.Maintenance;

public class MaintenanceDto
{
    public int ScheduleId { get; set; }
    public string MaintenanceCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string MaintenanceType { get; set; } = "PREVENTIVE";
    public DateTime? ScheduledDate { get; set; }
    public DateTime? CompletedDate { get; set; }
    public string? TechnicianName { get; set; }
    public decimal Cost { get; set; }
    public string Status { get; set; } = "SCHEDULED";
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
