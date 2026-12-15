using backend.Authorization;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Models;

namespace SecuAsset.Api.Data;

/// <summary>Khởi tạo dữ liệu gốc tối thiểu (Roles, Permissions, AssetStatuses, Admin mặc định) khi chạy lần đầu.</summary>
public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        await SeedRolesAsync(db, ct);
        await SeedPermissionsAsync(db, ct);
        await SeedAssetStatusesAsync(db, ct);
        await SeedDefaultAdminAsync(db, ct);
    }

    private static async Task SeedRolesAsync(AppDbContext db, CancellationToken ct)
    {
        var desired = new[]
        {
            new Role { RoleCode = "ADMIN", RoleName = "Quản trị viên", Description = "Toàn quyền quản trị hệ thống SecuAM" },
            new Role { RoleCode = "MANAGER", RoleName = "Quản lý", Description = "Quản lý tài sản, cấp phát, thu hồi và bảo trì" },
            new Role { RoleCode = "EMPLOYEE", RoleName = "Nhân viên", Description = "Xem tài sản được giao, xác nhận bàn giao và báo hỏng" },
        };

        var existingCodes = await db.Roles
            .Select(r => r.RoleCode)
            .ToListAsync(ct);

        var toAdd = desired
            .Where(r => !existingCodes.Contains(r.RoleCode, StringComparer.OrdinalIgnoreCase))
            .ToList();

        if (toAdd.Count > 0)
        {
            db.Roles.AddRange(toAdd);
            await db.SaveChangesAsync(ct);
        }
    }

    private static async Task SeedPermissionsAsync(AppDbContext db, CancellationToken ct)
    {
        var desiredPerms = new[]
        {
            new Permission { PermissionCode = Perms.Users, PermissionName = "Quản lý người dùng", ModuleName = "Users" },
            new Permission { PermissionCode = Perms.Departments, PermissionName = "Quản lý phòng ban", ModuleName = "Departments" },
            new Permission { PermissionCode = Perms.Categories, PermissionName = "Quản lý danh mục tài sản", ModuleName = "Categories" },
            new Permission { PermissionCode = Perms.Locations, PermissionName = "Quản lý vị trí lưu trữ", ModuleName = "Locations" },
            new Permission { PermissionCode = Perms.Assets, PermissionName = "Quản lý tài sản & luân chuyển", ModuleName = "Assets" },
            new Permission { PermissionCode = Perms.Maintenance, PermissionName = "Bảo trì & Sửa chữa", ModuleName = "Maintenance" },
            new Permission { PermissionCode = Perms.Reports, PermissionName = "Báo cáo & Kiểm kê", ModuleName = "Reports" },
            new Permission { PermissionCode = Perms.AuditLogs, PermissionName = "Nhật ký hệ thống", ModuleName = "AuditLogs" },
            new Permission { PermissionCode = Perms.Settings, PermissionName = "Cấu hình hệ thống", ModuleName = "Settings" },
            new Permission { PermissionCode = Perms.AdminDashboard, PermissionName = "Tổng quan Quản trị (Admin)", ModuleName = "Dashboard" },
            new Permission { PermissionCode = Perms.ManagerDashboard, PermissionName = "Tổng quan Quản lý tài sản", ModuleName = "Dashboard" },
            new Permission { PermissionCode = Perms.EmployeeAssets, PermissionName = "Tài sản cá nhân (Employee)", ModuleName = "Employee" },
        };

        var existingPerms = await db.Permissions.ToListAsync(ct);
        var addedPerms = desiredPerms
            .Where(p => existingPerms.All(ep => !string.Equals(ep.PermissionCode, p.PermissionCode, StringComparison.OrdinalIgnoreCase)))
            .ToList();

        if (addedPerms.Count > 0)
        {
            db.Permissions.AddRange(addedPerms);
            await db.SaveChangesAsync(ct);
            existingPerms.AddRange(addedPerms);
        }

        var roles = await db.Roles
            .Where(r => !r.IsDeleted)
            .ToListAsync(ct);
        var roleByCode = roles.ToDictionary(r => r.RoleCode, r => r, StringComparer.OrdinalIgnoreCase);

        var existingLinks = await db.RolePermissions.ToListAsync(ct);
        var linkMap = existingLinks.ToDictionary(rp => (rp.RoleId, rp.PermissionId));

        // Ma trận quyền chuẩn theo từng vai trò (View, Create, Update, Delete)
        var matrix = new Dictionary<(string RoleCode, string PermCode), (bool V, bool C, bool U, bool D)>
        {
            // ADMIN: toàn quyền hệ thống & quản lý tài sản, không dùng cổng tự phục vụ của Employee
            [("ADMIN", Perms.Users)] = (true, true, true, true),
            [("ADMIN", Perms.Departments)] = (true, true, true, true),
            [("ADMIN", Perms.Categories)] = (true, true, true, true),
            [("ADMIN", Perms.Locations)] = (true, true, true, true),
            [("ADMIN", Perms.Assets)] = (true, true, true, true),
            [("ADMIN", Perms.Maintenance)] = (true, true, true, true),
            [("ADMIN", Perms.Reports)] = (true, true, true, true),
            [("ADMIN", Perms.AuditLogs)] = (true, true, true, true),
            [("ADMIN", Perms.Settings)] = (true, true, true, true),
            [("ADMIN", Perms.AdminDashboard)] = (true, true, true, true),
            [("ADMIN", Perms.ManagerDashboard)] = (true, true, true, true),
            [("ADMIN", Perms.EmployeeAssets)] = (false, false, false, false),

            // MANAGER: quản lý tài sản, bảo trì, báo cáo, xem vị trí/phòng ban, sửa danh mục (không xóa danh mục)
            [("MANAGER", Perms.Users)] = (false, false, false, false),
            [("MANAGER", Perms.Departments)] = (true, false, false, false),
            [("MANAGER", Perms.Categories)] = (true, true, true, false),
            [("MANAGER", Perms.Locations)] = (true, false, false, false),
            [("MANAGER", Perms.Assets)] = (true, true, true, true),
            [("MANAGER", Perms.Maintenance)] = (true, true, true, false),
            [("MANAGER", Perms.Reports)] = (true, true, true, false),
            [("MANAGER", Perms.AuditLogs)] = (false, false, false, false),
            [("MANAGER", Perms.Settings)] = (true, false, false, false),
            [("MANAGER", Perms.AdminDashboard)] = (false, false, false, false),
            [("MANAGER", Perms.ManagerDashboard)] = (true, false, false, false),
            [("MANAGER", Perms.EmployeeAssets)] = (false, false, false, false),

            // EMPLOYEE: tự phục vụ tài sản cá nhân, xem danh mục/vị trí/cấu hình chung, gửi yêu cầu sửa chữa
            [("EMPLOYEE", Perms.Users)] = (false, false, false, false),
            [("EMPLOYEE", Perms.Departments)] = (false, false, false, false),
            [("EMPLOYEE", Perms.Categories)] = (true, false, false, false),
            [("EMPLOYEE", Perms.Locations)] = (true, false, false, false),
            [("EMPLOYEE", Perms.Assets)] = (false, false, false, false),
            [("EMPLOYEE", Perms.Maintenance)] = (true, true, false, false),
            [("EMPLOYEE", Perms.Reports)] = (false, false, false, false),
            [("EMPLOYEE", Perms.AuditLogs)] = (false, false, false, false),
            [("EMPLOYEE", Perms.Settings)] = (true, false, false, false),
            [("EMPLOYEE", Perms.AdminDashboard)] = (false, false, false, false),
            [("EMPLOYEE", Perms.ManagerDashboard)] = (false, false, false, false),
            [("EMPLOYEE", Perms.EmployeeAssets)] = (true, true, true, false),
        };

        var changed = false;
        foreach (var ((roleCode, permCode), (v, c, u, d)) in matrix)
        {
            if (!roleByCode.TryGetValue(roleCode, out var role)) continue;
            var perm = existingPerms.FirstOrDefault(p => string.Equals(p.PermissionCode, permCode, StringComparison.OrdinalIgnoreCase));
            if (perm is null) continue;

            if (linkMap.TryGetValue((role.RoleId, perm.PermissionId), out var existingRp))
            {
                if (existingRp.CanView != v || existingRp.CanCreate != c || existingRp.CanUpdate != u || existingRp.CanDelete != d)
                {
                    existingRp.CanView = v;
                    existingRp.CanCreate = c;
                    existingRp.CanUpdate = u;
                    existingRp.CanDelete = d;
                    changed = true;
                }
            }
            else
            {
                db.RolePermissions.Add(new RolePermission
                {
                    RoleId = role.RoleId,
                    PermissionId = perm.PermissionId,
                    CanView = v,
                    CanCreate = c,
                    CanUpdate = u,
                    CanDelete = d,
                });
                changed = true;
            }
        }

        if (changed)
            await db.SaveChangesAsync(ct);
    }

    private static async Task SeedAssetStatusesAsync(AppDbContext db, CancellationToken ct)
    {
        var desired = new[]
        {
            new AssetStatus { StatusCode = "IN_USE", StatusName = "Đang sử dụng", Tone = "blue", SortOrder = 1, IsActive = true },
            new AssetStatus { StatusCode = "IN_STOCK", StatusName = "Trong kho", Tone = "emerald", SortOrder = 2, IsActive = true },
            new AssetStatus { StatusCode = "MAINTENANCE", StatusName = "Đang bảo trì", Tone = "amber", SortOrder = 3, IsActive = true },
            new AssetStatus { StatusCode = "BROKEN", StatusName = "Bị hỏng", Tone = "red", SortOrder = 4, IsActive = true },
            new AssetStatus { StatusCode = "DISPOSED", StatusName = "Đã thanh lý", Tone = "slate", SortOrder = 5, IsActive = true },
        };

        var existingCodes = await db.AssetStatuses
            .Select(s => s.StatusCode)
            .ToListAsync(ct);

        var toAdd = desired
            .Where(s => !existingCodes.Contains(s.StatusCode, StringComparer.OrdinalIgnoreCase))
            .ToList();

        if (toAdd.Count > 0)
        {
            db.AssetStatuses.AddRange(toAdd);
            await db.SaveChangesAsync(ct);
        }
    }

    private static async Task SeedDefaultAdminAsync(AppDbContext db, CancellationToken ct)
    {
        var hasAdminUsername = await db.Users.AnyAsync(u => u.Username == "admin", ct);
        if (hasAdminUsername) return;

        var adminRole = await db.Roles.FirstOrDefaultAsync(r => r.RoleCode == "ADMIN" && !r.IsDeleted, ct);
        if (adminRole is null) return;

        var empCodeTaken = await db.Users.AnyAsync(u => u.EmployeeCode == "SEC-001", ct);
        var emailTaken = await db.Users.AnyAsync(u => u.Email == "admin@secuam.com", ct);
        var now = DateTime.UtcNow;

        db.Users.Add(new User
        {
            RoleId = adminRole.RoleId,
            EmployeeCode = empCodeTaken ? null : "SEC-001",
            Username = "admin",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("SecuAM@2026"),
            FullName = "Quản trị viên Hệ thống",
            Email = emailTaken ? null : "admin@secuam.com",
            Position = "Quản trị hệ thống",
            IsActive = true,
            IsDeleted = false,
            FailedLoginCount = 0,
            CreatedAt = now,
            UpdatedAt = now,
        });

        await db.SaveChangesAsync(ct);
    }
}
