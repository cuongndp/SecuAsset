using backend.Dtos.Common;
using backend.Dtos.Settings;
using backend.Services.AuditLogs;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Settings;

public class SettingService : ISettingService
{
    private readonly AppDbContext _db;
    private readonly IAuditLogService _audit;

    public SettingService(AppDbContext db, IAuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task<ApiResponse<SystemSettingsDto>> GetAsync(CancellationToken ct = default)
    {
        var entity = await GetOrCreateEntityAsync(ct);
        return ApiResponse<SystemSettingsDto>.Ok(ToDto(entity));
    }

    public async Task<ApiResponse<SystemSettingsDto>> UpdateAsync(
        UpdateSystemSettingsRequest request,
        CancellationToken ct = default)
    {
        var entity = await GetOrCreateEntityAsync(ct);

        entity.SystemName = request.SystemName.Trim();
        entity.SystemSubtitle = TrimOrNull(request.SystemSubtitle);
        entity.CompanyName = TrimOrNull(request.CompanyName);
        entity.SupportEmail = request.SupportEmail.Trim();
        entity.Hotline = TrimOrNull(request.Hotline);
        entity.Timezone = request.Timezone.Trim();
        entity.PrimaryTheme = request.PrimaryTheme.Trim();
        entity.CompactSidebarDefault = request.CompactSidebarDefault;
        entity.ShowBreadcrumb = request.ShowBreadcrumb;
        entity.EnableEmailNotification = request.EnableEmailNotification;
        entity.EnableBrowserAlert = request.EnableBrowserAlert;
        entity.WarrantyAlertDays = request.WarrantyAlertDays;
        entity.MaintenanceReminderDays = request.MaintenanceReminderDays;
        entity.AdminContactName = TrimOrNull(request.AdminContactName);
        entity.AdminContactEmail = TrimOrNull(request.AdminContactEmail);
        entity.AdminContactPhone = TrimOrNull(request.AdminContactPhone);
        entity.SessionTimeoutMinutes = request.SessionTimeoutMinutes;
        entity.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_SETTINGS",
            "Cấu hình hệ thống",
            $"{entity.SystemName} (Timeout: {entity.SessionTimeoutMinutes} phút)",
            "SystemSettings",
            "1",
            ct: ct);

        return ApiResponse<SystemSettingsDto>.Ok(ToDto(entity), "Đã lưu cấu hình hệ thống thành công");
    }

    private async Task<SystemSetting> GetOrCreateEntityAsync(CancellationToken ct)
    {
        var entity = await _db.SystemSettings.FirstOrDefaultAsync(s => s.SettingId == 1, ct);
        if (entity is not null) return entity;

        entity = new SystemSetting
        {
            SettingId = 1,
            AdminContactName = "Quản trị viên Hệ thống",
            AdminContactEmail = "admin@secuam.com",
            AdminContactPhone = "0901 234 501",
            UpdatedAt = DateTime.UtcNow,
        };
        _db.SystemSettings.Add(entity);
        await _db.SaveChangesAsync(ct);
        return entity;
    }

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static SystemSettingsDto ToDto(SystemSetting s) => new()
    {
        SystemName = s.SystemName,
        SystemSubtitle = s.SystemSubtitle,
        CompanyName = s.CompanyName,
        SupportEmail = s.SupportEmail,
        Hotline = s.Hotline,
        Timezone = s.Timezone,
        PrimaryTheme = s.PrimaryTheme,
        CompactSidebarDefault = s.CompactSidebarDefault,
        ShowBreadcrumb = s.ShowBreadcrumb,
        EnableEmailNotification = s.EnableEmailNotification,
        EnableBrowserAlert = s.EnableBrowserAlert,
        WarrantyAlertDays = s.WarrantyAlertDays,
        MaintenanceReminderDays = s.MaintenanceReminderDays,
        AdminContactName = s.AdminContactName,
        AdminContactEmail = s.AdminContactEmail,
        AdminContactPhone = s.AdminContactPhone,
        SessionTimeoutMinutes = s.SessionTimeoutMinutes,
        UpdatedAt = s.UpdatedAt,
    };
}
