using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("AssetAssignments")]
public class AssetAssignment
{
    [Key] public int AssignmentId { get; set; }
    [Required, MaxLength(30)] public string AssignmentCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public int EmployeeId { get; set; }
    public int DepartmentId { get; set; }
    public int? LocationId { get; set; }
    public int AssignedById { get; set; }
    public DateTime AssignedDate { get; set; } = DateTime.UtcNow;
    /// <summary>PENDING_CONFIRM, CONFIRMED.</summary>
    [Required, MaxLength(30)] public string HandoverStatus { get; set; } = "PENDING_CONFIRM";
    public DateTime? ConfirmedAt { get; set; }
    [MaxLength(500)] public string? Note { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public User Employee { get; set; } = null!;
    public Department Department { get; set; } = null!;
    public Location? Location { get; set; }
    public User AssignedBy { get; set; } = null!;
}
