using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("RepairRequests")]
public class RepairRequest
{
    [Key] public int RequestId { get; set; }
    [Required, MaxLength(30)] public string RequestCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public int RequesterId { get; set; }
    /// <summary>DAMAGE, MAINTENANCE, REPAIR.</summary>
    [Required, MaxLength(20)] public string RequestType { get; set; } = "DAMAGE";
    [Required, MaxLength(150)] public string IssueType { get; set; } = string.Empty;
    /// <summary>LOW, MEDIUM, HIGH, URGENT.</summary>
    [Required, MaxLength(20)] public string Priority { get; set; } = "MEDIUM";
    [Required, MaxLength(1000)] public string Description { get; set; } = string.Empty;
    [MaxLength(500)] public string? ImageUrl { get; set; }
    /// <summary>PENDING, APPROVED, IN_PROGRESS, COMPLETED, REJECTED.</summary>
    [Required, MaxLength(20)] public string Status { get; set; } = "PENDING";
    public int? ManagerId { get; set; }
    [MaxLength(500)] public string? ManagerNote { get; set; }
    [MaxLength(1000)] public string? Resolution { get; set; }
    [Column(TypeName = "decimal(18,2)")] public decimal Cost { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public User Requester { get; set; } = null!;
    public User? Manager { get; set; }
    public ICollection<Attachment> Attachments { get; set; } = new List<Attachment>();
}
