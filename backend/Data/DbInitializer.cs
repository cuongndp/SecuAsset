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
            new Permission { PermissionCode = Perms.Assets, PermissionName = "Quản lý tài sản", ModuleName = "Assets" },
            new Permission { PermissionCode = Perms.Maintenance, PermissionName = "Bảo trì & Sửa chữa", ModuleName = "Maintenance" },
            new Permission { PermissionCode = Perms.Reports, PermissionName = "Báo cáo & Kiểm kê", ModuleName = "Reports" },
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

        var adminRole = await db.Roles.FirstOrDefaultAsync(r => r.RoleCode == "ADMIN" && !r.IsDeleted, ct);
        var managerRole = await db.Roles.FirstOrDefaultAsync(r => r.RoleCode == "MANAGER" && !r.IsDeleted, ct);
        var existingLinks = await db.RolePermissions.ToListAsync(ct);

        var newLinks = new List<RolePermission>();

        foreach (var perm in existingPerms)
        {
            if (adminRole is not null &&
                !existingLinks.Any(rp => rp.RoleId == adminRole.RoleId && rp.PermissionId == perm.PermissionId))
            {
                newLinks.Add(new RolePermission
                {
                    RoleId = adminRole.RoleId,
                    PermissionId = perm.PermissionId,
                    CanView = true,
                    CanCreate = true,
                    CanUpdate = true,
                    CanDelete = true,
                });
            }

            if (managerRole is not null &&
                !existingLinks.Any(rp => rp.RoleId == managerRole.RoleId && rp.PermissionId == perm.PermissionId))
            {
                var isUsersPerm = string.Equals(perm.PermissionCode, Perms.Users, StringComparison.OrdinalIgnoreCase);
                newLinks.Add(new RolePermission
                {
                    RoleId = managerRole.RoleId,
                    PermissionId = perm.PermissionId,
                    CanView = true,
                    CanCreate = !isUsersPerm,
                    CanUpdate = !isUsersPerm,
                    CanDelete = false,
                });
            }
        }

        if (newLinks.Count > 0)
        {
            db.RolePermissions.AddRange(newLinks);
            await db.SaveChangesAsync(ct);
        }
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
