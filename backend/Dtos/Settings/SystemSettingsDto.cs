namespace backend.Dtos.Settings;

public class SystemSettingsDto
{
    public string SystemName { get; set; } = string.Empty;
    public string? SystemSubtitle { get; set; }
    public string? CompanyName { get; set; }
    public string SupportEmail { get; set; } = string.Empty;
    public string? Hotline { get; set; }
    public string Timezone { get; set; } = string.Empty;
    public string PrimaryTheme { get; set; } = string.Empty;
    public bool CompactSidebarDefault { get; set; }
    public bool ShowBreadcrumb { get; set; }
    public bool EnableEmailNotification { get; set; }
    public bool EnableBrowserAlert { get; set; }
    public int WarrantyAlertDays { get; set; }
    public int MaintenanceReminderDays { get; set; }
    public string? AdminContactName { get; set; }
    public string? AdminContactEmail { get; set; }
    public string? AdminContactPhone { get; set; }
    public int SessionTimeoutMinutes { get; set; }
    public DateTime UpdatedAt { get; set; }
}
