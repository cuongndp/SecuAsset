using backend.Dtos.RepairRequests;

namespace backend.Dtos.Dashboard;

public class ManagerDashboardDto
{
    public int TotalAssets { get; set; }
    public int InUseCount { get; set; }
    public int InStockCount { get; set; }
    public int MaintenanceCount { get; set; }
    public int BrokenCount { get; set; }
    public int DisposedCount { get; set; }
    public int PendingRepairCount { get; set; }
    public List<CategoryAssetCountDto> ByCategory { get; set; } = new();
    public List<RepairRequestDto> RecentRepairRequests { get; set; } = new();
}

public class CategoryAssetCountDto
{
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int Count { get; set; }
}
