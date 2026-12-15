using System.Security.Claims;
using backend.Dtos.Assignments;
using backend.Dtos.Common;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Assignments;

public class AssignmentService : IAssignmentService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public AssignmentService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<AssignmentDto>>> GetAllAsync(string? search = null, CancellationToken ct = default)
    {
        var q = _db.AssetAssignments
            .AsNoTracking()
            .Where(x => !x.Asset.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var kw = search.Trim();
            q = q.Where(x =>
                x.AssignmentCode.Contains(kw) ||
                x.Asset.AssetCode.Contains(kw) ||
                x.Asset.Name.Contains(kw) ||
                x.Employee.FullName.Contains(kw) ||
                x.Department.DepartmentName.Contains(kw));
        }

        var items = await q
            .OrderByDescending(x => x.AssignedDate)
            .ThenByDescending(x => x.AssignmentId)
            .Select(x => new AssignmentDto
            {
                AssignmentId = x.AssignmentId,
                AssignmentCode = x.AssignmentCode,
                AssetId = x.AssetId,
                AssetCode = x.Asset.AssetCode,
                AssetName = x.Asset.Name,
                AssetModel = x.Asset.Model,
                AssetSerial = x.Asset.SerialNumber,
                EmployeeId = x.EmployeeId,
                EmployeeName = x.Employee.FullName,
                DepartmentId = x.DepartmentId,
                DepartmentName = x.Department.DepartmentName,
                LocationId = x.LocationId,
                LocationName = x.Location != null ? x.Location.LocationName : null,
                AssignedById = x.AssignedById,
                AssignedByName = x.AssignedBy.FullName,
                AssignedDate = x.AssignedDate,
                HandoverStatus = x.HandoverStatus,
                ConfirmedAt = x.ConfirmedAt,
                Note = x.Note,
                CreatedAt = x.CreatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<AssignmentDto>>.Ok(items);
    }

    public async Task<ApiResponse<AssignmentDto>> CreateAsync(CreateAssignmentRequest request, CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var assignedById))
            return ApiResponse<AssignmentDto>.Fail("Không xác định được người thực hiện cấp phát.", "UNAUTHORIZED");

        var actor = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == assignedById && !u.IsDeleted, ct);
        if (actor is null)
            return ApiResponse<AssignmentDto>.Fail("Tài khoản thực hiện không tồn tại.", "UNAUTHORIZED");

        var asset = await _db.Assets
            .Include(a => a.Status)
            .FirstOrDefaultAsync(a => a.AssetId == request.AssetId && !a.IsDeleted, ct);
        if (asset is null)
            return ApiResponse<AssignmentDto>.Fail("Không tìm thấy tài sản cần cấp phát.", "NOT_FOUND");

        if (!string.Equals(asset.Status.StatusCode, "IN_STOCK", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<AssignmentDto>.Fail(
                "Chỉ có thể cấp phát tài sản đang ở trạng thái Trong kho (IN_STOCK).",
                "ASSET_NOT_IN_STOCK");
        }

        var employee = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == request.EmployeeId && !u.IsDeleted && u.IsActive, ct);
        if (employee is null)
            return ApiResponse<AssignmentDto>.Fail("Nhân viên nhận tài sản không tồn tại hoặc đang bị khóa.", "INVALID_EMPLOYEE");

        var department = await _db.Departments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.DepartmentId == request.DepartmentId && !d.IsDeleted, ct);
        if (department is null)
            return ApiResponse<AssignmentDto>.Fail("Phòng ban không hợp lệ.", "INVALID_DEPARTMENT");

        Location? location = null;
        if (request.LocationId.HasValue)
        {
            location = await _db.Locations
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.LocationId == request.LocationId.Value && !l.IsDeleted, ct);
            if (location is null)
                return ApiResponse<AssignmentDto>.Fail("Vị trí lắp đặt / sử dụng không hợp lệ.", "INVALID_LOCATION");
        }

        var inUseStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == "IN_USE", ct);
        if (inUseStatus is null)
            return ApiResponse<AssignmentDto>.Fail("Không tìm thấy cấu hình trạng thái IN_USE.", "STATUS_MISSING");

        var now = DateTime.UtcNow;
        var assignedDate = request.AssignedDate?.ToUniversalTime() ?? now;
        var nextNumber = (await _db.AssetAssignments.CountAsync(ct)) + 1;
        var code = $"BB-CP-{nextNumber:D4}";
        while (await _db.AssetAssignments.AnyAsync(a => a.AssignmentCode == code, ct))
        {
            nextNumber++;
            code = $"BB-CP-{nextNumber:D4}";
        }

        var oldStatusId = asset.StatusId;
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        var assignment = new AssetAssignment
        {
            AssignmentCode = code,
            AssetId = asset.AssetId,
            EmployeeId = employee.UserId,
            DepartmentId = department.DepartmentId,
            LocationId = location?.LocationId ?? asset.LocationId,
            AssignedById = actor.UserId,
            AssignedDate = assignedDate,
            HandoverStatus = "PENDING_CONFIRM",
            Note = note,
            CreatedAt = now,
        };

        asset.StatusId = inUseStatus.StatusId;
        asset.AssignedUserId = employee.UserId;
        asset.DepartmentId = department.DepartmentId;
        if (location is not null)
            asset.LocationId = location.LocationId;
        asset.AssignedDate = assignedDate;
        asset.HandoverStatus = "PENDING_CONFIRM";
        asset.UpdatedAt = now;

        _db.AssetAssignments.Add(assignment);
        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = asset.AssetId,
            EventType = "ASSIGN",
            OldStatusId = oldStatusId,
            NewStatusId = inUseStatus.StatusId,
            ChangedBy = actor.UserId,
            ActorName = actor.FullName,
            ChangedAt = now,
            Note = $"Cấp phát cho {employee.FullName} ({department.DepartmentName}) — Mã phiếu {code}",
        });

        _db.Notifications.Add(new Notification
        {
            TargetUserId = employee.UserId,
            Title = $"Bạn được cấp phát thiết bị {asset.AssetCode}",
            Message = $"{actor.FullName} đã lập phiếu cấp phát {code} cho thiết bị {asset.Name}. Vui lòng xác nhận bàn giao.",
            Type = "info",
            IsRead = false,
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "ASSIGN_ASSET",
            "Cấp phát tài sản",
            $"{code}: {asset.AssetCode} → {employee.FullName}",
            "AssetAssignments",
            assignment.AssignmentId.ToString(),
            actorUserId: actor.UserId,
            actorName: actor.FullName,
            ct: ct);

        return ApiResponse<AssignmentDto>.Ok(new AssignmentDto
        {
            AssignmentId = assignment.AssignmentId,
            AssignmentCode = assignment.AssignmentCode,
            AssetId = asset.AssetId,
            AssetCode = asset.AssetCode,
            AssetName = asset.Name,
            AssetModel = asset.Model,
            AssetSerial = asset.SerialNumber,
            EmployeeId = employee.UserId,
            EmployeeName = employee.FullName,
            DepartmentId = department.DepartmentId,
            DepartmentName = department.DepartmentName,
            LocationId = assignment.LocationId,
            LocationName = location?.LocationName,
            AssignedById = actor.UserId,
            AssignedByName = actor.FullName,
            AssignedDate = assignment.AssignedDate,
            HandoverStatus = assignment.HandoverStatus,
            ConfirmedAt = assignment.ConfirmedAt,
            Note = assignment.Note,
            CreatedAt = assignment.CreatedAt,
        }, $"Đã lập phiếu cấp phát {code} thành công");
    }
}
