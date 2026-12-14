using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Settings;

public class UpdateSystemSettingsRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên hệ thống.")]
    [MaxLength(150)]
    public string SystemName { get; set; } = string.Empty;

    [MaxLength(250)]
    public string? SystemSubtitle { get; set; }

    [MaxLength(200)]
    public string? CompanyName { get; set; }

    [Required(ErrorMessage = "Vui lòng nhập Email hỗ trợ kỹ thuật.")]
    [EmailAddress(ErrorMessage = "Email hỗ trợ không hợp lệ."), MaxLength(150)]
    public string SupportEmail { get; set; } = string.Empty;

    [MaxLength(30)]
    public string? Hotline { get; set; }

    [Required(ErrorMessage = "Vui lòng nhập múi giờ.")]
    [MaxLength(80)]
    public string Timezone { get; set; } = "Asia/Ho_Chi_Minh (GMT+7)";

    [Required, MaxLength(50)]
    public string PrimaryTheme { get; set; } = "navy-blue";

    public bool CompactSidebarDefault { get; set; }
    public bool ShowBreadcrumb { get; set; } = true;
    public bool EnableEmailNotification { get; set; } = true;
    public bool EnableBrowserAlert { get; set; } = true;

    [Range(1, 365, ErrorMessage = "Số ngày nhắc bảo hành phải từ 1 đến 365.")]
    public int WarrantyAlertDays { get; set; } = 30;

    [Range(1, 365, ErrorMessage = "Số ngày nhắc bảo trì phải từ 1 đến 365.")]
    public int MaintenanceReminderDays { get; set; } = 7;

    [MaxLength(150)]
    public string? AdminContactName { get; set; }

    [EmailAddress(ErrorMessage = "Email quản trị viên không hợp lệ."), MaxLength(150)]
    public string? AdminContactEmail { get; set; }

    [MaxLength(20)]
    public string? AdminContactPhone { get; set; }

    [Range(5, 1440, ErrorMessage = "Thời gian hết phiên phải từ 5 đến 1440 phút.")]
    public int SessionTimeoutMinutes { get; set; } = 60;
}
