using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;
using System.Linq.Expressions;
using System.Security.Claims;

namespace backend.Authorization;

public enum PermissionAction { View, Create, Update, Delete }

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = true)]
public class HasPermissionAttribute : TypeFilterAttribute
{
    public HasPermissionAttribute(string permissionCode, PermissionAction action)
        : base(typeof(HasPermissionFilter))
    {
        Arguments = new object[] { permissionCode, action };
    }
}

public class HasPermissionFilter : IAsyncAuthorizationFilter
{
    private readonly string _permissionCode;
    private readonly PermissionAction _action;
    private readonly IPermissionCacheService _permCache;
    private readonly AppDbContext _db;

    public HasPermissionFilter(
        string permissionCode,
        PermissionAction action,
        IPermissionCacheService permCache,
        AppDbContext db)
    {
        _permissionCode = permissionCode;
        _action = action;
        _permCache = permCache;
        _db = db;
    }

    public async Task OnAuthorizationAsync(AuthorizationFilterContext ctx)
    {
        // endpoint có [AllowAnonymous] thì bỏ qua
        if (ctx.ActionDescriptor.EndpointMetadata.OfType<IAllowAnonymous>().Any())
            return;

        var user = ctx.HttpContext.User;

        // chưa đăng nhập → 401
        if (user.Identity?.IsAuthenticated != true)
        {
            ctx.Result = Fail(401, "UNAUTHENTICATED", "Vui lòng đăng nhập để thực hiện chức năng này");
            return;
        }

        if (!int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            ctx.Result = Fail(401, "INVALID_TOKEN", "Token không hợp lệ");
            return;
        }

        var ct = ctx.HttpContext.RequestAborted;
        var roleCode = user.FindFirstValue(ClaimTypes.Role);

        bool allowed;
        if (!string.IsNullOrWhiteSpace(roleCode))
        {
            // Ưu tiên kiểm tra từ Redis cache (Cache Miss mới fallback về SQL Server)
            allowed = await _permCache.HasPermissionAsync(roleCode, _permissionCode, _action, ct);
        }
        else
        {
            Expression<Func<RolePermission, bool>> flag = _action switch
            {
                PermissionAction.View => rp => rp.CanView,
                PermissionAction.Create => rp => rp.CanCreate,
                PermissionAction.Update => rp => rp.CanUpdate,
                PermissionAction.Delete => rp => rp.CanDelete,
                _ => rp => false
            };

            allowed = await (
                from u in _db.Users
                join rp in _db.RolePermissions on u.RoleId equals rp.RoleId
                join p in _db.Permissions on rp.PermissionId equals p.PermissionId
                where u.UserId == userId
                      && !u.IsDeleted
                      && u.IsActive
                      && !u.Role.IsDeleted
                      && p.PermissionCode == _permissionCode
                select rp
            ).AnyAsync(flag, ct);
        }

        if (!allowed)
            ctx.Result = Fail(403, "FORBIDDEN_ACCESS", "Bạn không có quyền thực hiện chức năng này");
    }

    private static JsonResult Fail(int status, string code, string message) =>
        new(new { success = false, status, code, message }) { StatusCode = status };
}
