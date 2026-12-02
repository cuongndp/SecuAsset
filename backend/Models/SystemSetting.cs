using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("SystemSettings")]
public class SystemSetting
{
    [Key, DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int SettingId { get; set; } = 1;
    [Required, MaxLength(150)] public string SystemName { get; set; } = "SecuAM Enterprise";
    [MaxLength(250)] public string? SystemSubtitle { get; set; } = "Hệ thống Quản lý Tài sản & Thiết bị An ninh";
    [MaxLength(200)] public string? CompanyName { get; set; } = "Công ty Cổ phần Công nghệ & An ninh SecuTech";
    [Required, MaxLength(150)] public string SupportEmail { get; set; } = "support@secuam.com";
    [MaxLength(30)] public string? Hotline { get; set; } = "1900 6868";
    [Required, MaxLength(80)] public string Timezone { get; set; } = "Asia/Ho_Chi_Minh (GMT+7)";
    [Required, MaxLength(50)] public string PrimaryTheme { get; set; } = "navy-blue";
    public bool CompactSidebarDefault { get; set; }
    public bool ShowBreadcrumb { get; set; } = true;
    public bool EnableEmailNotification { get; set; } = true;
    public bool EnableBrowserAlert { get; set; } = true;
    public int WarrantyAlertDays { get; set; } = 30;
    public int MaintenanceReminderDays { get; set; } = 7;
    [MaxLength(150)] public string? AdminContactName { get; set; }
    [MaxLength(150)] public string? AdminContactEmail { get; set; }
    [MaxLength(20)] public string? AdminContactPhone { get; set; }
    public int SessionTimeoutMinutes { get; set; } = 60;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
