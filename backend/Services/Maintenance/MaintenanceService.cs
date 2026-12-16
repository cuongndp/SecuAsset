using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.Maintenance;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Maintenance;

public class MaintenanceService : IMaintenanceService
{
    private static readonly HashSet<string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "PREVENTIVE", "CORRECTIVE"
    };

    private static readonly HashSet<string> AllowedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "SCHEDULED", "IN_PROGRESS", "COMPLETED", "OVERDUE"
    };

    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public MaintenanceService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<MaintenanceDto>>> GetAllAsync(MaintenanceQueryParams query, CancellationToken ct = default)
    {
        var q = _db.MaintenanceSchedules
            .AsNoTracking()
            .Where(m => m.IsActive && !m.Asset.IsDeleted);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(m =>
                (m.MaintenanceCode != null && m.MaintenanceCode.Contains(kw)) ||
                m.Title.Contains(kw) ||
                m.Asset.AssetCode.Contains(kw) ||
                m.Asset.Name.Contains(kw) ||
                (m.TechnicianName != null && m.TechnicianName.Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(query.Status) &&
            !string.Equals(query.Status, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var st = query.Status.Trim().ToUpperInvariant();
            q = q.Where(m => m.Status == st);
        }

        var items = await q
            .OrderByDescending(m => m.CreatedAt)
            .ThenByDescending(m => m.ScheduleId)
            .Select(m => new MaintenanceDto
            {
                ScheduleId = m.ScheduleId,
                MaintenanceCode = m.MaintenanceCode ?? $"BT-{m.ScheduleId:D4}",
                AssetId = m.AssetId,
                AssetCode = m.Asset.AssetCode,
                AssetName = m.Asset.Name,
                Title = m.Title,
                MaintenanceType = m.MaintenanceType,
                ScheduledDate = m.ScheduledDate,
                CompletedDate = m.CompletedDate,
                TechnicianName = m.TechnicianName,
                Cost = m.Cost,
                Status = m.Status,
                Notes = m.Notes,
                CreatedAt = m.CreatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<MaintenanceDto>>.Ok(items);
    }

    public async Task<ApiResponse<MaintenanceDto>> CreateAsync(SaveMaintenanceRequest request, CancellationToken ct = default)
    {
        var mType = string.IsNullOrWhiteSpace(request.MaintenanceType)
            ? "PREVENTIVE"
            : request.MaintenanceType.Trim().ToUpperInvariant();
        if (!AllowedTypes.Contains(mType))
            return ApiResponse<MaintenanceDto>.Fail("Loại bảo trì không hợp lệ.", "INVALID_TYPE");

        var status = string.IsNullOrWhiteSpace(request.Status)
            ? "SCHEDULED"
            : request.Status.Trim().ToUpperInvariant();
        if (!AllowedStatuses.Contains(status))
            return ApiResponse<MaintenanceDto>.Fail("Trạng thái bảo trì không hợp lệ.", "INVALID_STATUS");

        var asset = await _db.Assets
            .Include(a => a.Status)
            .FirstOrDefaultAsync(a => a.AssetId == request.AssetId && !a.IsDeleted, ct);
        if (asset is null)
            return ApiResponse<MaintenanceDto>.Fail("Không tìm thấy thiết bị.", "NOT_FOUND");

        if (string.Equals(asset.Status.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<MaintenanceDto>.Fail("Không thể lập lịch bảo trì cho thiết bị đã thanh lý.", "ASSET_DISPOSED");

        var (actorUserId, actorName) = await ResolveCurrentActorAsync(ct);
        var now = DateTime.UtcNow;

        var nextNumber = (await _db.MaintenanceSchedules.CountAsync(ct)) + 1;
        var code = $"BT-{nextNumber:D4}";
        while (await _db.MaintenanceSchedules.AnyAsync(m => m.MaintenanceCode == code, ct))
        {
            nextNumber++;
            code = $"BT-{nextNumber:D4}";
        }

        var schedule = new MaintenanceSchedule
        {
            MaintenanceCode = code,
            AssetId = asset.AssetId,
            Title = request.Title.Trim(),
            MaintenanceType = mType,
            ScheduledDate = request.ScheduledDate?.ToUniversalTime() ?? now,
            CompletedDate = status == "COMPLETED" ? now : null,
            LastDoneDate = status == "COMPLETED" ? now : null,
            TechnicianName = string.IsNullOrWhiteSpace(request.TechnicianName) ? null : request.TechnicianName.Trim(),
            Cost = request.Cost,
            Status = status,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            IsActive = true,
            CreatedAt = now,
        };

        _db.MaintenanceSchedules.Add(schedule);
        await _db.SaveChangesAsync(ct);

        await SyncAssetAndRecordAsync(schedule, asset, oldScheduleStatus: null, actorUserId, actorName, now, ct);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_MAINTENANCE",
            "Bảo trì & Sửa chữa",
            $"{code}: {asset.AssetCode} — {schedule.Title}",
            "MaintenanceSchedules",
            schedule.ScheduleId.ToString(),
            actorUserId: actorUserId,
            actorName: actorName,
            ct: ct);

        return ApiResponse<MaintenanceDto>.Ok(ToDto(schedule, asset), $"Đã tạo lịch bảo trì {code} thành công");
    }

    public async Task<ApiResponse<MaintenanceDto>> UpdateAsync(int id, UpdateMaintenanceRequest request, CancellationToken ct = default)
    {
        var schedule = await _db.MaintenanceSchedules
            .Include(m => m.Asset).ThenInclude(a => a.Status)
            .FirstOrDefaultAsync(m => m.ScheduleId == id && m.IsActive && !m.Asset.IsDeleted, ct);

        if (schedule is null)
            return ApiResponse<MaintenanceDto>.Fail("Không tìm thấy phiếu bảo trì.", "NOT_FOUND");

        var oldStatus = schedule.Status;

        if (!string.IsNullOrWhiteSpace(request.Title))
            schedule.Title = request.Title.Trim();

        if (!string.IsNullOrWhiteSpace(request.MaintenanceType))
        {
            var mType = request.MaintenanceType.Trim().ToUpperInvariant();
            if (!AllowedTypes.Contains(mType))
                return ApiResponse<MaintenanceDto>.Fail("Loại bảo trì không hợp lệ.", "INVALID_TYPE");
            schedule.MaintenanceType = mType;
        }

        if (request.ScheduledDate.HasValue)
            schedule.ScheduledDate = request.ScheduledDate.Value.ToUniversalTime();

        if (request.TechnicianName is not null)
            schedule.TechnicianName = string.IsNullOrWhiteSpace(request.TechnicianName) ? null : request.TechnicianName.Trim();

        if (request.Cost.HasValue)
            schedule.Cost = request.Cost.Value;

        if (request.Notes is not null)
            schedule.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            var newStatus = request.Status.Trim().ToUpperInvariant();
            if (!AllowedStatuses.Contains(newStatus))
                return ApiResponse<MaintenanceDto>.Fail("Trạng thái bảo trì không hợp lệ.", "INVALID_STATUS");
            schedule.Status = newStatus;
        }

        var now = DateTime.UtcNow;
        if (schedule.Status == "COMPLETED")
        {
            schedule.CompletedDate ??= now;
            schedule.LastDoneDate = now;
        }
        else if (oldStatus == "COMPLETED" && schedule.Status != "COMPLETED")
        {
            schedule.CompletedDate = null;
        }

        var (actorUserId, actorName) = await ResolveCurrentActorAsync(ct);
        await SyncAssetAndRecordAsync(schedule, schedule.Asset, oldStatus, actorUserId, actorName, now, ct);

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_MAINTENANCE",
            "Bảo trì & Sửa chữa",
            $"{schedule.MaintenanceCode}: {schedule.Asset.AssetCode} ({schedule.Status})",
            "MaintenanceSchedules",
            schedule.ScheduleId.ToString(),
            actorUserId: actorUserId,
            actorName: actorName,
            ct: ct);

        return ApiResponse<MaintenanceDto>.Ok(ToDto(schedule, schedule.Asset), $"Đã cập nhật phiếu bảo trì {schedule.MaintenanceCode}");
    }

    private async Task SyncAssetAndRecordAsync(
        MaintenanceSchedule schedule,
        Asset asset,
        string? oldScheduleStatus,
        int? actorUserId,
        string actorName,
        DateTime now,
        CancellationToken ct)
    {
        var becameInProgress = schedule.Status == "IN_PROGRESS" && oldScheduleStatus != "IN_PROGRESS";
        var becameCompleted = schedule.Status == "COMPLETED" && oldScheduleStatus != "COMPLETED";

        if (becameInProgress)
        {
            var mntStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == "MAINTENANCE", ct);
            if (mntStatus is not null && asset.StatusId != mntStatus.StatusId)
            {
                var oldAssetStatusId = asset.StatusId;
                asset.StatusId = mntStatus.StatusId;
                asset.UpdatedAt = now;

                _db.AssetStatusHistories.Add(new AssetStatusHistory
                {
                    AssetId = asset.AssetId,
                    EventType = "MAINTENANCE",
                    OldStatusId = oldAssetStatusId,
                    NewStatusId = mntStatus.StatusId,
                    ChangedBy = actorUserId,
                    ActorName = actorName,
                    ChangedAt = now,
                    Note = $"Đưa thiết bị đi bảo trì ({schedule.MaintenanceCode}): {schedule.Title}",
                });
            }

            await UpsertMaintenanceRecordAsync(schedule, actorUserId, "IN_PROGRESS", now, ct);
        }
        else if (becameCompleted)
        {
            if (string.Equals(asset.Status.StatusCode, "MAINTENANCE", StringComparison.OrdinalIgnoreCase))
            {
                var targetCode = asset.AssignedUserId.HasValue ? "IN_USE" : "IN_STOCK";
                var targetStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == targetCode, ct);
                if (targetStatus is not null)
                {
                    var oldAssetStatusId = asset.StatusId;
                    asset.StatusId = targetStatus.StatusId;
                    asset.UpdatedAt = now;

                    _db.AssetStatusHistories.Add(new AssetStatusHistory
                    {
                        AssetId = asset.AssetId,
                        EventType = "MAINTENANCE_DONE",
                        OldStatusId = oldAssetStatusId,
                        NewStatusId = targetStatus.StatusId,
                        ChangedBy = actorUserId,
                        ActorName = actorName,
                        ChangedAt = now,
                        Note = $"Hoàn tất bảo trì ({schedule.MaintenanceCode}): {schedule.Title}",
                    });
                }
            }

            await UpsertMaintenanceRecordAsync(schedule, actorUserId, "COMPLETED", now, ct);
        }
    }

    private async Task UpsertMaintenanceRecordAsync(
        MaintenanceSchedule schedule,
        int? actorUserId,
        string recordStatus,
        DateTime now,
        CancellationToken ct)
    {
        var existing = await _db.MaintenanceRecords
            .FirstOrDefaultAsync(r => r.ScheduleId == schedule.ScheduleId, ct);

        if (existing is not null)
        {
            existing.Status = recordStatus;
            existing.Cost = schedule.Cost;
            existing.Description = schedule.Title;
            existing.Result = schedule.Notes;
            if (recordStatus == "COMPLETED")
                existing.CompletedAt = now;
            return;
        }

        var nextRecNum = (await _db.MaintenanceRecords.CountAsync(ct)) + 1;
        var recCode = $"MR-{nextRecNum:D4}";
        while (await _db.MaintenanceRecords.AnyAsync(r => r.RecordCode == recCode, ct))
        {
            nextRecNum++;
            recCode = $"MR-{nextRecNum:D4}";
        }

        _db.MaintenanceRecords.Add(new MaintenanceRecord
        {
            RecordCode = recCode,
            AssetId = schedule.AssetId,
            ScheduleId = schedule.ScheduleId,
            Status = recordStatus,
            RecordType = schedule.MaintenanceType,
            Description = schedule.Title,
            StartedAt = schedule.ScheduledDate ?? now,
            CompletedAt = recordStatus == "COMPLETED" ? now : null,
            Cost = schedule.Cost,
            Result = schedule.Notes,
            CreatedBy = actorUserId,
            CreatedAt = now,
        });
    }

    private async Task<(int? UserId, string ActorName)> ResolveCurrentActorAsync(CancellationToken ct)
    {
        var http = _httpContextAccessor.HttpContext;
        if (http is null) return (null, "Hệ thống");

        int? userId = int.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid)
            ? uid
            : null;

        if (userId.HasValue)
        {
            var fullName = await _db.Users
                .AsNoTracking()
                .Where(u => u.UserId == userId.Value)
                .Select(u => u.FullName)
                .FirstOrDefaultAsync(ct);

            if (!string.IsNullOrWhiteSpace(fullName))
                return (userId, fullName);
        }

        var claimName = http.User.FindFirstValue(ClaimTypes.Name)
            ?? http.User.FindFirstValue(ClaimTypes.Email)
            ?? "Hệ thống";

        return (userId, claimName);
    }

    private static MaintenanceDto ToDto(MaintenanceSchedule m, Asset asset) => new()
    {
        ScheduleId = m.ScheduleId,
        MaintenanceCode = m.MaintenanceCode ?? $"BT-{m.ScheduleId:D4}",
        AssetId = m.AssetId,
        AssetCode = asset.AssetCode,
        AssetName = asset.Name,
        Title = m.Title,
        MaintenanceType = m.MaintenanceType,
        ScheduledDate = m.ScheduledDate,
        CompletedDate = m.CompletedDate,
        TechnicianName = m.TechnicianName,
        Cost = m.Cost,
        Status = m.Status,
        Notes = m.Notes,
        CreatedAt = m.CreatedAt,
    };
}
