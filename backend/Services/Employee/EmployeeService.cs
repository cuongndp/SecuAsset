using System.Security.Claims;
using backend.Dtos.Assets;
using backend.Dtos.Common;
using backend.Dtos.Employee;
using backend.Dtos.Maintenance;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Employee;

public class EmployeeService : IEmployeeService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public EmployeeService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<EmployeeDashboardDto>> GetDashboardAsync(CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
            return ApiResponse<EmployeeDashboardDto>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var myAssets = await _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted && a.AssignedUserId == userId.Value)
            .OrderByDescending(a => a.AssignedDate ?? a.UpdatedAt ?? a.CreatedAt)
            .ThenByDescending(a => a.AssetId)
            .Select(a => new AssetDto
            {
                AssetId = a.AssetId,
                AssetCode = a.AssetCode,
                Name = a.Name,
                CategoryId = a.CategoryId,
                CategoryCode = a.Category.CategoryCode,
                CategoryName = a.Category.CategoryName,
                LocationId = a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : null,
                DepartmentId = a.DepartmentId,
                DepartmentName = a.Department != null ? a.Department.DepartmentName : null,
                AssignedUserId = a.AssignedUserId,
                AssignedUserName = a.AssignedUser != null ? a.AssignedUser.FullName : null,
                StatusCode = a.Status.StatusCode,
                StatusName = a.Status.StatusName,
                HandoverStatus = a.HandoverStatus,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                PurchasePrice = a.PurchasePrice,
                WarrantyUntil = a.WarrantyUntil,
                AssignedDate = a.AssignedDate,
                ImageUrl = a.ImageUrl,
                QrValue = a.QrCodes
                    .Where(qr => qr.IsActive)
                    .OrderByDescending(qr => qr.IssuedAt)
                    .Select(qr => qr.QRValue)
                    .FirstOrDefault(),
                Description = a.Description,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
            })
            .ToListAsync(ct);

        var myRequestStats = await _db.RepairRequests
            .AsNoTracking()
            .Where(r => !r.Asset.IsDeleted && r.RequesterId == userId.Value)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Processing = g.Count(r => r.Status == "PENDING" || r.Status == "APPROVED" || r.Status == "IN_PROGRESS"),
                Completed = g.Count(r => r.Status == "COMPLETED"),
            })
            .FirstOrDefaultAsync(ct);

        var upcomingMaintenances = await _db.MaintenanceSchedules
            .AsNoTracking()
            .Where(m => m.IsActive && !m.Asset.IsDeleted && m.Asset.AssignedUserId == userId.Value && m.Status != "COMPLETED")
            .OrderBy(m => m.ScheduledDate ?? m.CreatedAt)
            .Take(5)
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

        var notifications = await _db.Notifications
            .AsNoTracking()
            .Where(n =>
                (n.TargetRoleCode == null || n.TargetRoleCode == "EMPLOYEE") &&
                (n.TargetUserId == null || n.TargetUserId == userId.Value))
            .OrderByDescending(n => n.CreatedAt)
            .Take(6)
            .Select(n => new EmployeeNotificationDto
            {
                NotificationId = n.NotificationId,
                Title = n.Title,
                Message = n.Message,
                Type = n.Type,
                IsRead = n.IsRead,
                CreatedAt = n.CreatedAt,
            })
            .ToListAsync(ct);

        var dto = new EmployeeDashboardDto
        {
            TotalMyAssets = myAssets.Count,
            InUseCount = myAssets.Count(a => string.Equals(a.StatusCode, "IN_USE", StringComparison.OrdinalIgnoreCase)),
            PendingConfirmCount = myAssets.Count(a => string.Equals(a.HandoverStatus, "PENDING_CONFIRM", StringComparison.OrdinalIgnoreCase)),
            ProcessingRequestCount = myRequestStats?.Processing ?? 0,
            CompletedRequestCount = myRequestStats?.Completed ?? 0,
            RecentAssets = myAssets.Take(5).ToList(),
            UpcomingMaintenances = upcomingMaintenances,
            Notifications = notifications,
        };

        return ApiResponse<EmployeeDashboardDto>.Ok(dto);
    }

    public async Task<ApiResponse<List<AssetDto>>> GetMyAssetsAsync(
        EmployeeAssetQueryParams query,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
            return ApiResponse<List<AssetDto>>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var q = _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted && a.AssignedUserId == userId.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(a =>
                a.AssetCode.Contains(kw) ||
                a.Name.Contains(kw) ||
                (a.SerialNumber != null && a.SerialNumber.Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(query.StatusCode) &&
            !string.Equals(query.StatusCode, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var st = query.StatusCode.Trim().ToUpperInvariant();
            q = q.Where(a => a.Status.StatusCode == st);
        }

        var items = await q
            .OrderByDescending(a => a.AssignedDate ?? a.UpdatedAt ?? a.CreatedAt)
            .ThenByDescending(a => a.AssetId)
            .Select(a => new AssetDto
            {
                AssetId = a.AssetId,
                AssetCode = a.AssetCode,
                Name = a.Name,
                CategoryId = a.CategoryId,
                CategoryCode = a.Category.CategoryCode,
                CategoryName = a.Category.CategoryName,
                LocationId = a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : null,
                DepartmentId = a.DepartmentId,
                DepartmentName = a.Department != null ? a.Department.DepartmentName : null,
                AssignedUserId = a.AssignedUserId,
                AssignedUserName = a.AssignedUser != null ? a.AssignedUser.FullName : null,
                StatusCode = a.Status.StatusCode,
                StatusName = a.Status.StatusName,
                HandoverStatus = a.HandoverStatus,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                PurchasePrice = a.PurchasePrice,
                WarrantyUntil = a.WarrantyUntil,
                AssignedDate = a.AssignedDate,
                ImageUrl = a.ImageUrl,
                QrValue = a.QrCodes
                    .Where(qr => qr.IsActive)
                    .OrderByDescending(qr => qr.IssuedAt)
                    .Select(qr => qr.QRValue)
                    .FirstOrDefault(),
                Description = a.Description,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<AssetDto>>.Ok(items);
    }

    public async Task<ApiResponse<AssetDetailDto>> GetMyAssetByIdAsync(int assetId, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
            return ApiResponse<AssetDetailDto>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var dto = await _db.Assets
            .AsNoTracking()
            .Where(a => a.AssetId == assetId && !a.IsDeleted && a.AssignedUserId == userId.Value)
            .Select(a => new AssetDetailDto
            {
                AssetId = a.AssetId,
                AssetCode = a.AssetCode,
                Name = a.Name,
                CategoryId = a.CategoryId,
                CategoryCode = a.Category.CategoryCode,
                CategoryName = a.Category.CategoryName,
                LocationId = a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : null,
                DepartmentId = a.DepartmentId,
                DepartmentName = a.Department != null ? a.Department.DepartmentName : null,
                AssignedUserId = a.AssignedUserId,
                AssignedUserName = a.AssignedUser != null ? a.AssignedUser.FullName : null,
                StatusCode = a.Status.StatusCode,
                StatusName = a.Status.StatusName,
                HandoverStatus = a.HandoverStatus,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                PurchasePrice = a.PurchasePrice,
                WarrantyUntil = a.WarrantyUntil,
                AssignedDate = a.AssignedDate,
                ImageUrl = a.ImageUrl,
                QrValue = a.QrCodes
                    .Where(qr => qr.IsActive)
                    .OrderByDescending(qr => qr.IssuedAt)
                    .Select(qr => qr.QRValue)
                    .FirstOrDefault(),
                Description = a.Description,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
                Histories = a.StatusHistories
                    .OrderByDescending(h => h.ChangedAt)
                    .ThenByDescending(h => h.HistoryId)
                    .Select(h => new AssetHistoryDto
                    {
                        HistoryId = h.HistoryId,
                        EventType = h.EventType,
                        OldStatusCode = h.OldStatus != null ? h.OldStatus.StatusCode : null,
                        NewStatusCode = h.NewStatus != null ? h.NewStatus.StatusCode : null,
                        ActorName = h.ActorName ?? (h.ChangedByUser != null ? h.ChangedByUser.FullName : "Hệ thống"),
                        ChangedAt = h.ChangedAt,
                        Note = h.Note,
                    })
                    .ToList(),
            })
            .FirstOrDefaultAsync(ct);

        if (dto is null)
            return ApiResponse<AssetDetailDto>.Fail("Không tìm thấy thiết bị thuộc quyền quản lý của bạn.", "NOT_FOUND");

        return ApiResponse<AssetDetailDto>.Ok(dto);
    }

    public async Task<ApiResponse<AssetDto>> ConfirmHandoverAsync(int assetId, CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
            return ApiResponse<AssetDto>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == userId.Value && !u.IsDeleted && u.IsActive, ct);
        if (user is null)
            return ApiResponse<AssetDto>.Fail("Tài khoản không hợp lệ.", "UNAUTHORIZED");

        var asset = await _db.Assets
            .Include(a => a.Category)
            .Include(a => a.Location)
            .Include(a => a.Department)
            .Include(a => a.Status)
            .Include(a => a.AssignedUser)
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == assetId && !a.IsDeleted, ct);

        if (asset is null || asset.AssignedUserId != user.UserId)
            return ApiResponse<AssetDto>.Fail("Thiết bị không thuộc danh sách được cấp phát cho bạn.", "NOT_FOUND");

        if (!string.Equals(asset.HandoverStatus, "PENDING_CONFIRM", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<AssetDto>.Fail("Thiết bị không ở trạng thái chờ xác nhận nhận.", "INVALID_STATUS");

        var now = DateTime.UtcNow;
        asset.HandoverStatus = "CONFIRMED";
        asset.UpdatedAt = now;

        var pendingAssignment = await _db.AssetAssignments
            .Where(x => x.AssetId == asset.AssetId && x.EmployeeId == user.UserId && x.HandoverStatus == "PENDING_CONFIRM")
            .OrderByDescending(x => x.AssignedDate)
            .ThenByDescending(x => x.AssignmentId)
            .FirstOrDefaultAsync(ct);

        if (pendingAssignment is not null)
        {
            pendingAssignment.HandoverStatus = "CONFIRMED";
            pendingAssignment.ConfirmedAt = now;
        }

        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = asset.AssetId,
            EventType = "CONFIRM_HANDOVER",
            OldStatusId = asset.StatusId,
            NewStatusId = asset.StatusId,
            ChangedBy = user.UserId,
            ActorName = user.FullName,
            ChangedAt = now,
            Note = "Nhân viên xác nhận đã nhận bàn giao tài sản",
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            action: "CONFIRM_HANDOVER",
            module: "Tài sản cá nhân",
            targetSummary: $"Xác nhận nhận bàn giao {asset.AssetCode} — {asset.Name}",
            entityName: "Asset",
            entityId: asset.AssetId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email,
            actorName: user.FullName,
            roleCode: _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Role) ?? "EMPLOYEE",
            ipAddress: _httpContextAccessor.HttpContext?.Connection.RemoteIpAddress?.ToString(),
            ct: ct);

        return ApiResponse<AssetDto>.Ok(MapAssetDto(asset), $"Đã xác nhận nhận bàn giao thiết bị {asset.AssetCode}.");
    }

    public async Task<ApiResponse<AssetDto>> RequestReturnAsync(
        int assetId,
        RequestAssetReturnDto request,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue)
            return ApiResponse<AssetDto>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var reason = request.Reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason))
            return ApiResponse<AssetDto>.Fail("Vui lòng nhập lý do trả thiết bị.", "INVALID_REASON");

        var user = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == userId.Value && !u.IsDeleted && u.IsActive, ct);
        if (user is null)
            return ApiResponse<AssetDto>.Fail("Tài khoản không hợp lệ.", "UNAUTHORIZED");

        var asset = await _db.Assets
            .Include(a => a.Category)
            .Include(a => a.Location)
            .Include(a => a.Department)
            .Include(a => a.Status)
            .Include(a => a.AssignedUser)
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == assetId && !a.IsDeleted, ct);

        if (asset is null || asset.AssignedUserId != user.UserId)
            return ApiResponse<AssetDto>.Fail("Thiết bị không thuộc danh sách được cấp phát cho bạn.", "NOT_FOUND");

        if (!string.Equals(asset.HandoverStatus, "CONFIRMED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<AssetDto>.Fail("Chỉ có thể đề nghị trả thiết bị sau khi đã xác nhận nhận bàn giao.", "INVALID_STATUS");

        var now = DateTime.UtcNow;
        asset.HandoverStatus = "PENDING_RETURN";
        asset.UpdatedAt = now;

        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = asset.AssetId,
            EventType = "REQUEST_RETURN",
            OldStatusId = asset.StatusId,
            NewStatusId = asset.StatusId,
            ChangedBy = user.UserId,
            ActorName = user.FullName,
            ChangedAt = now,
            Note = $"Đề nghị trả tài sản: {reason}",
        });

        _db.Notifications.Add(new Notification
        {
            TargetRoleCode = "MANAGER",
            Title = "Đề nghị trả tài sản",
            Message = $"{user.FullName} đề nghị trả thiết bị {asset.AssetCode} ({asset.Name}): {reason}",
            Type = "info",
            IsRead = false,
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            action: "REQUEST_RETURN",
            module: "Tài sản cá nhân",
            targetSummary: $"Đề nghị trả {asset.AssetCode}: {reason}",
            entityName: "Asset",
            entityId: asset.AssetId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email,
            actorName: user.FullName,
            roleCode: _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Role) ?? "EMPLOYEE",
            ipAddress: _httpContextAccessor.HttpContext?.Connection.RemoteIpAddress?.ToString(),
            ct: ct);

        return ApiResponse<AssetDto>.Ok(MapAssetDto(asset), $"Đã gửi đề nghị trả tài sản {asset.AssetCode}.");
    }

    private int? GetCurrentUserId()
    {
        var raw = _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out var id) ? id : null;
    }

    private static AssetDto MapAssetDto(Asset a) => new()
    {
        AssetId = a.AssetId,
        AssetCode = a.AssetCode,
        Name = a.Name,
        CategoryId = a.CategoryId,
        CategoryCode = a.Category.CategoryCode,
        CategoryName = a.Category.CategoryName,
        LocationId = a.LocationId,
        LocationName = a.Location?.LocationName,
        DepartmentId = a.DepartmentId,
        DepartmentName = a.Department?.DepartmentName,
        AssignedUserId = a.AssignedUserId,
        AssignedUserName = a.AssignedUser?.FullName,
        StatusCode = a.Status.StatusCode,
        StatusName = a.Status.StatusName,
        HandoverStatus = a.HandoverStatus,
        Brand = a.Brand,
        Model = a.Model,
        SerialNumber = a.SerialNumber,
        PurchaseDate = a.PurchaseDate,
        PurchasePrice = a.PurchasePrice,
        WarrantyUntil = a.WarrantyUntil,
        AssignedDate = a.AssignedDate,
        ImageUrl = a.ImageUrl,
        QrValue = a.QrCodes.Where(qr => qr.IsActive).OrderByDescending(qr => qr.IssuedAt).Select(qr => qr.QRValue).FirstOrDefault(),
        Description = a.Description,
        CreatedAt = a.CreatedAt,
        UpdatedAt = a.UpdatedAt,
    };
}
