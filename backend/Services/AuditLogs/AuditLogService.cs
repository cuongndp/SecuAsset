using System.Security.Claims;
using backend.Dtos.AuditLogs;
using backend.Dtos.Common;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.AuditLogs;

public class AuditLogService : IAuditLogService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<AuditLogService> _logger;

    public AuditLogService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        ILogger<AuditLogService> logger)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task<ApiResponse<List<AuditLogDto>>> GetAllAsync(
        AuditLogQueryParams query,
        CancellationToken ct = default)
    {
        var q = _db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(l =>
                (l.ActorName != null && l.ActorName.Contains(kw)) ||
                (l.ActorEmail != null && l.ActorEmail.Contains(kw)) ||
                (l.Action != null && l.Action.Contains(kw)) ||
                (l.Module != null && l.Module.Contains(kw)) ||
                (l.TargetSummary != null && l.TargetSummary.Contains(kw)) ||
                (l.IpAddress != null && l.IpAddress.Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(query.ActorEmail) &&
            !string.Equals(query.ActorEmail, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var actor = query.ActorEmail.Trim();
            q = q.Where(l => l.ActorEmail == actor);
        }

        // Quy đổi ngày lọc theo giờ Việt Nam (UTC+7) sang UTC để khớp thời điểm lưu trong DB
        if (query.FromDate.HasValue)
        {
            var fromUtc = query.FromDate.Value.Date.AddHours(-7);
            q = q.Where(l => l.CreatedAt >= fromUtc);
        }

        if (query.ToDate.HasValue)
        {
            var toExclusiveUtc = query.ToDate.Value.Date.AddDays(1).AddHours(-7);
            q = q.Where(l => l.CreatedAt < toExclusiveUtc);
        }

        var items = await q
            .OrderByDescending(l => l.CreatedAt)
            .ThenByDescending(l => l.LogId)
            .Take(200)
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

        return ApiResponse<List<AuditLogDto>>.Ok(items);
    }

    public async Task LogAsync(
        string action,
        string module,
        string targetSummary,
        string? entityName = null,
        string? entityId = null,
        string status = "SUCCESS",
        int? actorUserId = null,
        string? actorEmail = null,
        string? actorName = null,
        string? roleCode = null,
        string? ipAddress = null,
        string? oldValue = null,
        string? newValue = null,
        CancellationToken ct = default)
    {
        try
        {
            var http = _httpContextAccessor.HttpContext;
            var resolvedUserId = actorUserId;

            if (!resolvedUserId.HasValue &&
                int.TryParse(http?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var claimUid))
            {
                resolvedUserId = claimUid;
            }

            if (resolvedUserId.HasValue && (string.IsNullOrWhiteSpace(actorName) || string.IsNullOrWhiteSpace(actorEmail) || string.IsNullOrWhiteSpace(roleCode)))
            {
                var actor = await _db.Users
                    .AsNoTracking()
                    .Where(u => u.UserId == resolvedUserId.Value)
                    .Select(u => new
                    {
                        u.FullName,
                        u.Email,
                        u.Username,
                        RoleCode = u.Role.RoleCode,
                    })
                    .FirstOrDefaultAsync(ct);

                if (actor is not null)
                {
                    actorName ??= actor.FullName;
                    actorEmail ??= actor.Email ?? actor.Username;
                    roleCode ??= actor.RoleCode;
                }
            }

            var resolvedIp = ipAddress;
            if (string.IsNullOrWhiteSpace(resolvedIp) && http is not null)
            {
                var forwarded = http.Request.Headers["X-Forwarded-For"].FirstOrDefault();
                resolvedIp = !string.IsNullOrWhiteSpace(forwarded)
                    ? forwarded.Split(',')[0].Trim()
                    : http.Connection.RemoteIpAddress?.ToString();
            }

            _db.AuditLogs.Add(new AuditLog
            {
                UserId = resolvedUserId,
                ActorEmail = Truncate(actorEmail, 150),
                ActorName = Truncate(actorName, 150),
                RoleCode = Truncate(roleCode ?? http?.User.FindFirstValue(ClaimTypes.Role), 30),
                Action = Truncate(action, 50),
                Module = Truncate(module, 100),
                TargetSummary = Truncate(targetSummary, 255),
                EntityName = Truncate(entityName, 100),
                EntityId = Truncate(entityId, 50),
                OldValue = oldValue,
                NewValue = newValue,
                IpAddress = Truncate(resolvedIp, 45),
                Status = Truncate(status, 20) ?? "SUCCESS",
                CreatedAt = DateTime.UtcNow,
            });

            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không thể ghi AuditLog cho hành động {Action}", action);
        }
    }

    private static string? Truncate(string? value, int maxLen)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLen ? trimmed : trimmed[..maxLen];
    }
}
