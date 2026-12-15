using backend.Dtos.Common;
using backend.Dtos.Departments;
using backend.Services.AuditLogs;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Departments;

public class DepartmentService : IDepartmentService
{
    private readonly AppDbContext _db;
    private readonly IAuditLogService _audit;

    public DepartmentService(AppDbContext db, IAuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task<ApiResponse<List<DepartmentDto>>> GetAllAsync(DepartmentQueryParams query, CancellationToken ct = default)
    {
        var q = _db.Departments.Where(d => !d.IsDeleted).AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(d =>
                d.DepartmentCode.Contains(kw) ||
                d.DepartmentName.Contains(kw) ||
                (d.ManagerName != null && d.ManagerName.Contains(kw)));
        }

        if (string.Equals(query.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(d => d.IsActive);
        else if (string.Equals(query.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(d => !d.IsActive);

        var items = await q
            .OrderBy(d => d.DepartmentName)
            .Select(d => new DepartmentDto
            {
                DepartmentId = d.DepartmentId,
                Code = d.DepartmentCode,
                Name = d.DepartmentName,
                ManagerName = d.ManagerName,
                Phone = d.Phone,
                Location = d.LocationNote,
                Description = d.Description,
                Status = d.IsActive ? "ACTIVE" : "INACTIVE",
                MemberCount = d.Users.Count(u => !u.IsDeleted)
            })
            .ToListAsync(ct);

        return ApiResponse<List<DepartmentDto>>.Ok(items);
    }

    public async Task<ApiResponse<List<DepartmentMemberDto>>> GetMembersAsync(int id, CancellationToken ct = default)
    {
        var exists = await _db.Departments.AnyAsync(d => d.DepartmentId == id && !d.IsDeleted, ct);
        if (!exists)
            return ApiResponse<List<DepartmentMemberDto>>.Fail("Không tìm thấy phòng ban", "NOT_FOUND");

        var members = await _db.Users
            .Include(u => u.Role)
            .Where(u => u.DepartmentId == id && !u.IsDeleted)
            .OrderBy(u => u.FullName)
            .Select(u => new DepartmentMemberDto
            {
                UserId = u.UserId,
                EmployeeCode = u.EmployeeCode,
                Username = u.Username,
                FullName = u.FullName,
                Email = u.Email,
                Position = u.Position,
                Role = u.Role.RoleCode,
                Status = u.IsActive ? "ACTIVE" : "LOCKED"
            })
            .ToListAsync(ct);

        return ApiResponse<List<DepartmentMemberDto>>.Ok(members);
    }

    public async Task<ApiResponse<DepartmentDto>> CreateAsync(SaveDepartmentRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        var duplicate = await _db.Departments.AnyAsync(d => d.DepartmentCode == code, ct);
        if (duplicate)
            return ApiResponse<DepartmentDto>.Fail("Mã phòng ban đã tồn tại", "DUPLICATE_CODE");

        var entity = new Department
        {
            DepartmentCode = code,
            DepartmentName = request.Name.Trim(),
            ManagerName = string.IsNullOrWhiteSpace(request.ManagerName) ? null : request.ManagerName.Trim(),
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            LocationNote = string.IsNullOrWhiteSpace(request.Location) ? null : request.Location.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            IsActive = !string.Equals(request.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase),
            IsDeleted = false,
            CreatedAt = DateTime.UtcNow
        };

        _db.Departments.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_DEPARTMENT",
            "Quản lý phòng ban",
            $"{entity.DepartmentCode} — {entity.DepartmentName}",
            "Departments",
            entity.DepartmentId.ToString(),
            ct: ct);

        return ApiResponse<DepartmentDto>.Ok(ToDto(entity, 0), "Đã thêm phòng ban thành công");
    }

    public async Task<ApiResponse<DepartmentDto>> UpdateAsync(int id, SaveDepartmentRequest request, CancellationToken ct = default)
    {
        var entity = await _db.Departments
            .Include(d => d.Users)
            .FirstOrDefaultAsync(d => d.DepartmentId == id && !d.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<DepartmentDto>.Fail("Không tìm thấy phòng ban", "NOT_FOUND");

        var code = request.Code.Trim().ToUpperInvariant();
        var duplicate = await _db.Departments.AnyAsync(d => d.DepartmentCode == code && d.DepartmentId != id, ct);
        if (duplicate)
            return ApiResponse<DepartmentDto>.Fail("Mã phòng ban đã tồn tại", "DUPLICATE_CODE");

        entity.DepartmentCode = code;
        entity.DepartmentName = request.Name.Trim();
        entity.ManagerName = string.IsNullOrWhiteSpace(request.ManagerName) ? null : request.ManagerName.Trim();
        entity.Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
        entity.LocationNote = string.IsNullOrWhiteSpace(request.Location) ? null : request.Location.Trim();
        entity.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        entity.IsActive = !string.Equals(request.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_DEPARTMENT",
            "Quản lý phòng ban",
            $"{entity.DepartmentCode} — {entity.DepartmentName}",
            "Departments",
            entity.DepartmentId.ToString(),
            ct: ct);

        var memberCount = entity.Users.Count(u => !u.IsDeleted);
        return ApiResponse<DepartmentDto>.Ok(ToDto(entity, memberCount), "Đã cập nhật phòng ban");
    }

    public async Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Departments.FirstOrDefaultAsync(d => d.DepartmentId == id && !d.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<object>.Fail("Không tìm thấy phòng ban", "NOT_FOUND");

        var hasUsers = await _db.Users.AnyAsync(u => u.DepartmentId == id && !u.IsDeleted, ct);
        var hasAssets = await _db.Assets.AnyAsync(a => a.DepartmentId == id && !a.IsDeleted, ct);
        if (hasUsers || hasAssets)
            return ApiResponse<object>.Fail("Không thể xóa phòng ban đang có nhân viên hoặc tài sản trực thuộc", "IN_USE");

        entity.IsDeleted = true;
        entity.IsActive = false;
        entity.DepartmentCode = $"{entity.DepartmentCode}_DEL_{entity.DepartmentId}";

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "DELETE_DEPARTMENT",
            "Quản lý phòng ban",
            $"{entity.DepartmentName} (ID: {entity.DepartmentId})",
            "Departments",
            entity.DepartmentId.ToString(),
            status: "WARNING",
            ct: ct);

        return ApiResponse<object>.Ok(null, "Đã xóa phòng ban thành công");
    }

    private static DepartmentDto ToDto(Department d, int memberCount) => new()
    {
        DepartmentId = d.DepartmentId,
        Code = d.DepartmentCode,
        Name = d.DepartmentName,
        ManagerName = d.ManagerName,
        Phone = d.Phone,
        Location = d.LocationNote,
        Description = d.Description,
        Status = d.IsActive ? "ACTIVE" : "INACTIVE",
        MemberCount = memberCount
    };
    public async Task<ApiResponse<List<DepartmentMemberDto>>> GetManagerOptionsAsync(CancellationToken ct = default)
    {
        var users = await _db.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted && u.IsActive)
            .OrderBy(u => u.FullName)
            .Select(u => new DepartmentMemberDto
            {
                UserId = u.UserId,
                EmployeeCode = u.EmployeeCode,
                Username = u.Username,
                FullName = u.FullName,
                Email = u.Email,
                Position = u.Position,
                DepartmentId = u.DepartmentId,
                Role = u.Role.RoleCode,
                Status = u.IsActive ? "ACTIVE" : "LOCKED",
            })
            .ToListAsync(ct);

        return ApiResponse<List<DepartmentMemberDto>>.Ok(users);
    }
}