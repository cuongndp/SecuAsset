using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("MaintenanceSchedules")]
public class MaintenanceSchedule
{
    [Key] public int ScheduleId { get; set; }
    [MaxLength(30)] public string? MaintenanceCode { get; set; }
    public int AssetId { get; set; }
    public int? AssignedTo { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    /// <summary>PREVENTIVE hoặc CORRECTIVE.</summary>
    [Required, MaxLength(20)] public string MaintenanceType { get; set; } = "PREVENTIVE";
    public DateTime? ScheduledDate { get; set; }
    public DateTime? CompletedDate { get; set; }
    [MaxLength(150)] public string? TechnicianName { get; set; }
    [Column(TypeName = "decimal(18,2)")] public decimal Cost { get; set; }
    /// <summary>SCHEDULED, IN_PROGRESS, COMPLETED, OVERDUE.</summary>
    [Required, MaxLength(30)] public string Status { get; set; } = "SCHEDULED";
    [MaxLength(1000)] public string? Notes { get; set; }
    public int? IntervalDays { get; set; }
    public DateTime? NextDueDate { get; set; }
    public DateTime? LastDoneDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public User? AssignedUser { get; set; }
    public ICollection<MaintenanceRecord> Records { get; set; } = new List<MaintenanceRecord>();
}
