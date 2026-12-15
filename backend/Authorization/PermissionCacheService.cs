using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using StackExchange.Redis;

namespace backend.Authorization;

public class PermissionCacheService : IPermissionCacheService
{
    private const string CacheKeyPrefix = "auth:role_perms:";
    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(30);

    private readonly AppDbContext _db;
    private readonly IConnectionMultiplexer _redis;
    private readonly ILogger<PermissionCacheService> _logger;

    public PermissionCacheService(
        AppDbContext db,
        IConnectionMultiplexer redis,
        ILogger<PermissionCacheService> logger)
    {
        _db = db;
        _redis = redis;
        _logger = logger;
    }

    public async Task<List<string>> GetPermissionsByRoleCodeAsync(string roleCode, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(roleCode))
            return new List<string>();

        var normalizedRole = roleCode.Trim().ToUpperInvariant();
        var cacheKey = $"{CacheKeyPrefix}{normalizedRole}";

        // 1. Thử đọc từ Redis trước
        try
        {
            var cached = await _redis.GetDatabase().StringGetAsync(cacheKey);
            if (!cached.IsNullOrEmpty)
            {
                var parsed = JsonSerializer.Deserialize<List<string>>(cached!);
                if (parsed is not null)
                    return parsed;
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không đọc được cache phân quyền từ Redis cho role {RoleCode}, fallback về DB", normalizedRole);
        }

        // 2. Cache Miss (hoặc Redis tạm lỗi): truy vấn SQL Server
        var rolePerms = await _db.RolePermissions
            .AsNoTracking()
            .Where(rp => !rp.Role.IsDeleted && rp.Role.RoleCode == normalizedRole)
            .Select(rp => new
            {
                rp.Permission.PermissionCode,
                rp.CanView,
                rp.CanCreate,
                rp.CanUpdate,
                rp.CanDelete,
            })
            .ToListAsync(ct);

        var result = new List<string>(rolePerms.Count * 4);
        foreach (var rp in rolePerms)
        {
            var code = rp.PermissionCode.ToLowerInvariant();
            if (rp.CanView) result.Add($"{code}.view");
            if (rp.CanCreate) result.Add($"{code}.create");
            if (rp.CanUpdate) result.Add($"{code}.update");
            if (rp.CanDelete) result.Add($"{code}.delete");
        }

        // 3. Lưu vào Redis với TTL 30 phút
        try
        {
            await _redis.GetDatabase().StringSetAsync(cacheKey, JsonSerializer.Serialize(result), CacheTtl);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không ghi được cache phân quyền vào Redis cho role {RoleCode}", normalizedRole);
        }

        return result;
    }

    public async Task<bool> HasPermissionAsync(
        string roleCode,
        string permissionCode,
        PermissionAction action,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(roleCode) || string.IsNullOrWhiteSpace(permissionCode))
            return false;

        var actionName = action switch
        {
            PermissionAction.View => "view",
            PermissionAction.Create => "create",
            PermissionAction.Update => "update",
            PermissionAction.Delete => "delete",
            _ => string.Empty,
        };
        if (string.IsNullOrEmpty(actionName)) return false;

        var perms = await GetPermissionsByRoleCodeAsync(roleCode, ct);
        var expected = $"{permissionCode.Trim().ToLowerInvariant()}.{actionName}";
        return perms.Contains(expected, StringComparer.OrdinalIgnoreCase);
    }

    public async Task InvalidateRoleAsync(string roleCode)
    {
        if (string.IsNullOrWhiteSpace(roleCode)) return;
        var cacheKey = $"{CacheKeyPrefix}{roleCode.Trim().ToUpperInvariant()}";
        try
        {
            await _redis.GetDatabase().KeyDeleteAsync(cacheKey);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không xóa được cache phân quyền Redis cho role {RoleCode}", roleCode);
        }
    }

    public async Task InvalidateAllRolesAsync(CancellationToken ct = default)
    {
        var roleCodes = await _db.Roles
            .AsNoTracking()
            .Where(r => !r.IsDeleted)
            .Select(r => r.RoleCode)
            .ToListAsync(ct);

        try
        {
            var redisDb = _redis.GetDatabase();
            var keys = roleCodes
                .Select(c => (RedisKey)$"{CacheKeyPrefix}{c.Trim().ToUpperInvariant()}")
                .ToArray();
            if (keys.Length > 0)
                await redisDb.KeyDeleteAsync(keys);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không xóa được toàn bộ cache phân quyền trên Redis");
        }
    }
}
