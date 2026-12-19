using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.Notifications;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Notifications;

public class NotificationService : INotificationService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public NotificationService(AppDbContext db, IHttpContextAccessor httpContextAccessor)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
    }

    public async Task<ApiResponse<NotificationFeedDto>> GetMyNotificationsAsync(int limit = 20, CancellationToken ct = default)
    {
        var actor = await ResolveCurrentActorAsync(ct);
        if (actor is null)
            return ApiResponse<NotificationFeedDto>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var safeLimit = Math.Clamp(limit, 1, 50);
        var query = BuildVisibleQuery(actor.Value.UserId, actor.Value.RoleCode);

        var unreadCount = await query.CountAsync(n => !n.IsRead, ct);
        var items = await query
            .AsNoTracking()
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.NotificationId)
            .Take(safeLimit)
            .Select(n => new NotificationDto
            {
                NotificationId = n.NotificationId,
                Title = n.Title,
                Message = n.Message,
                Type = n.Type,
                IsRead = n.IsRead,
                CreatedAt = n.CreatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<NotificationFeedDto>.Ok(new NotificationFeedDto
        {
            UnreadCount = unreadCount,
            Items = items,
        });
    }

    public async Task<ApiResponse<bool>> MarkAsReadAsync(int notificationId, CancellationToken ct = default)
    {
        var actor = await ResolveCurrentActorAsync(ct);
        if (actor is null)
            return ApiResponse<bool>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var notification = await BuildVisibleQuery(actor.Value.UserId, actor.Value.RoleCode)
            .FirstOrDefaultAsync(n => n.NotificationId == notificationId, ct);

        if (notification is null)
            return ApiResponse<bool>.Fail("Không tìm thấy thông báo.", "NOT_FOUND");

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            await _db.SaveChangesAsync(ct);
        }

        return ApiResponse<bool>.Ok(true, "Đã đánh dấu đã đọc thông báo.");
    }

    public async Task<ApiResponse<int>> MarkAllAsReadAsync(CancellationToken ct = default)
    {
        var actor = await ResolveCurrentActorAsync(ct);
        if (actor is null)
            return ApiResponse<int>.Fail("Không xác định được tài khoản đăng nhập.", "UNAUTHORIZED");

        var unread = await BuildVisibleQuery(actor.Value.UserId, actor.Value.RoleCode)
            .Where(n => !n.IsRead)
            .ToListAsync(ct);

        if (unread.Count > 0)
        {
            foreach (var item in unread)
                item.IsRead = true;

            await _db.SaveChangesAsync(ct);
        }

        return ApiResponse<int>.Ok(unread.Count, "Đã đánh dấu đã đọc tất cả thông báo.");
    }

    private IQueryable<Notification> BuildVisibleQuery(int userId, string roleCode) =>
        _db.Notifications.Where(n =>
            (n.TargetRoleCode == null || n.TargetRoleCode == roleCode) &&
            (n.TargetUserId == null || n.TargetUserId == userId));

    private async Task<(int UserId, string RoleCode)?> ResolveCurrentActorAsync(CancellationToken ct)
    {
        var rawId = _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(rawId, out var userId))
            return null;

        var user = await _db.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => u.UserId == userId && !u.IsDeleted && u.IsActive, ct);

        if (user is null)
            return null;

        var roleCode = !string.IsNullOrWhiteSpace(user.Role?.RoleCode)
            ? user.Role.RoleCode
            : (_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.Role) ?? string.Empty);

        return (user.UserId, roleCode);
    }
}
