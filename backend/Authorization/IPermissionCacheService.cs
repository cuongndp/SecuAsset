namespace backend.Authorization;

public interface IPermissionCacheService
{
    Task<List<string>> GetPermissionsByRoleCodeAsync(string roleCode, CancellationToken ct = default);
    Task<bool> HasPermissionAsync(string roleCode, string permissionCode, PermissionAction action, CancellationToken ct = default);
    Task InvalidateRoleAsync(string roleCode);
    Task InvalidateAllRolesAsync(CancellationToken ct = default);
}
