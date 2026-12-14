using backend.Dtos.AuditLogs;
using backend.Dtos.Common;
using backend.Dtos.Dashboard;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;

namespace backend.Services.Dashboard;

public class AdminDashboardService : IAdminDashboardService
{
    private readonly AppDbContext _db;

    public AdminDashboardService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<AdminDashboardDto>> GetAsync(CancellationToken ct = default)
    {
        var userCounts = await _db.Users
            .AsNoTracking()
            .Where(u => !u.IsDeleted)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Active = g.Count(u => u.IsActive),
                Locked = g.Count(u => !u.IsActive),
            })
            .FirstOrDefaultAsync(ct);

        var deptCounts = await _db.Departments
            .AsNoTracking()
            .Where(d => !d.IsDeleted)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Active = g.Count(d => d.IsActive),
            })
            .FirstOrDefaultAsync(ct);

        var roles = await _db.Roles
            .AsNoTracking()
            .Where(r => !r.IsDeleted)
            .OrderBy(r => r.RoleId)
            .Select(r => new RoleCountDto
            {
                RoleCode = r.RoleCode,
                RoleName = r.RoleName,
                Count = r.Users.Count(u => !u.IsDeleted),
            })
            .ToListAsync(ct);

        var activityByModule = await _db.AuditLogs
            .AsNoTracking()
            .GroupBy(l => l.Module ?? "Hệ thống")
            .Select(g => new ModuleActivityDto
            {
                Module = g.Key,
                Count = g.Count(),
            })
            .OrderByDescending(x => x.Count)
            .Take(8)
            .ToListAsync(ct);

        var recentLogs = await _db.AuditLogs
            .AsNoTracking()
            .OrderByDescending(l => l.CreatedAt)
            .ThenByDescending(l => l.LogId)
            .Take(6)
            .Select(l => new AuditLogDto
            {
                LogId = l.LogId,
                ActorEmail = l.ActorEmail ?? "system@secuam.com",
                ActorName = l.ActorName ?? "Hệ thống",
                RoleCode = l.RoleCode ?? "SYSTEM",
                Action = l.Action ?? "ACTION",
                Module = l.Module ?? "Hệ thống",
                TargetSummary = l.TargetSummary ?? "—",
                EntityName = l.EntityName,
                EntityId = l.EntityId,
                IpAddress = l.IpAddress ?? "—",
                Status = l.Status,
                CreatedAt = l.CreatedAt,
            })
            .ToListAsync(ct);

        var dto = new AdminDashboardDto
        {
            TotalUsers = userCounts?.Total ?? 0,
            ActiveUsers = userCounts?.Active ?? 0,
            LockedUsers = userCounts?.Locked ?? 0,
            TotalRoles = roles.Count,
            TotalDepartments = deptCounts?.Total ?? 0,
            ActiveDepartments = deptCounts?.Active ?? 0,
            UsersByRole = roles,
            ActivityByModule = activityByModule,
            RecentLogs = recentLogs,
        };

        return ApiResponse<AdminDashboardDto>.Ok(dto);
    }
}
