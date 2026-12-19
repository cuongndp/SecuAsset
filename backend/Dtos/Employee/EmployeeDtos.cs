using System.ComponentModel.DataAnnotations;
using backend.Dtos.Assets;
using backend.Dtos.Maintenance;

namespace backend.Dtos.Employee;

public class EmployeeDashboardDto
{
    public int TotalMyAssets { get; set; }
    public int InUseCount { get; set; }
    public int PendingConfirmCount { get; set; }
    public int ProcessingRequestCount { get; set; }
    public int CompletedRequestCount { get; set; }
    public List<AssetDto> RecentAssets { get; set; } = new();
    public List<MaintenanceDto> UpcomingMaintenances { get; set; } = new();
    public List<EmployeeNotificationDto> Notifications { get; set; } = new();
}

public class EmployeeNotificationDto
{
    public int NotificationId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Type { get; set; } = "info";
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class EmployeeAssetQueryParams
{
    public string? Search { get; set; }
    public string? StatusCode { get; set; }
}

public class RequestAssetReturnDto
{
    [Required(ErrorMessage = "Vui lòng nhập lý do trả thiết bị.")]
    [MaxLength(500)]
    public string Reason { get; set; } = string.Empty;
}
