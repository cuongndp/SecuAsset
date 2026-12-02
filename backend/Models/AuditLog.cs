using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("AuditLogs")]
public class AuditLog
{
    [Key] public long LogId { get; set; }
    public int? UserId { get; set; }
    [MaxLength(150)] public string? ActorEmail { get; set; }
    [MaxLength(150)] public string? ActorName { get; set; }
    [MaxLength(30)] public string? RoleCode { get; set; }
    [MaxLength(50)] public string? Action { get; set; }
    [MaxLength(100)] public string? Module { get; set; }
    [MaxLength(255)] public string? TargetSummary { get; set; }
    [MaxLength(100)] public string? EntityName { get; set; }
    [MaxLength(50)] public string? EntityId { get; set; }
    public string? OldValue { get; set; }
    public string? NewValue { get; set; }
    [MaxLength(45)] public string? IpAddress { get; set; }
    /// <summary>SUCCESS, WARNING, FAILED.</summary>
    [Required, MaxLength(20)] public string Status { get; set; } = "SUCCESS";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? User { get; set; }
}
