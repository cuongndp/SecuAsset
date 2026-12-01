using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("MaintenanceRecords")]
public class MaintenanceRecord
{
    [Key] public int RecordId { get; set; }
    [MaxLength(30)] public string? RecordCode { get; set; }
    public int AssetId { get; set; }
    public int? ScheduleId { get; set; }
    public int? RepairRequestId { get; set; }
    public int? TechnicianId { get; set; }
    /// <summary>SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED.</summary>
    [Required, MaxLength(30)] public string Status { get; set; } = "SCHEDULED";
    /// <summary>PREVENTIVE hoặc CORRECTIVE.</summary>
    [MaxLength(20)] public string? RecordType { get; set; }
    [MaxLength(1000)] public string? Description { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    [Column(TypeName = "decimal(18,2)")] public decimal? Cost { get; set; }
    [MaxLength(500)] public string? Result { get; set; }
    public int? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public MaintenanceSchedule? Schedule { get; set; }
    public RepairRequest? RepairRequest { get; set; }
    public User? Technician { get; set; }
    public ICollection<Attachment> Attachments { get; set; } = new List<Attachment>();
}
