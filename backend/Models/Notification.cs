using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("Notifications")]
public class Notification
{
    [Key] public int NotificationId { get; set; }
    [MaxLength(30)] public string? TargetRoleCode { get; set; }
    public int? TargetUserId { get; set; }
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string Message { get; set; } = string.Empty;
    /// <summary>info, warning.</summary>
    [Required, MaxLength(20)] public string Type { get; set; } = "info";
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User? TargetUser { get; set; }
}
