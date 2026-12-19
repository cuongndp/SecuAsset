using backend.Dtos.Common;
using backend.Dtos.Notifications;

namespace backend.Services.Notifications;

public interface INotificationService
{
    Task<ApiResponse<NotificationFeedDto>> GetMyNotificationsAsync(int limit = 20, CancellationToken ct = default);
    Task<ApiResponse<bool>> MarkAsReadAsync(int notificationId, CancellationToken ct = default);
    Task<ApiResponse<int>> MarkAllAsReadAsync(CancellationToken ct = default);
}
