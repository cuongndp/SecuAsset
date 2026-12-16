namespace backend.Dtos.RepairRequests;

public class RepairRequestDto
{
    public int RequestId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public int RequesterId { get; set; }
    public string RequesterName { get; set; } = string.Empty;
    public string RequesterEmail { get; set; } = string.Empty;
    public string RequestType { get; set; } = "DAMAGE";
    public string IssueType { get; set; } = string.Empty;
    public string Priority { get; set; } = "MEDIUM";
    public string Description { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public string Status { get; set; } = "PENDING";
    public int? ManagerId { get; set; }
    public string? ManagerName { get; set; }
    public string? ManagerNote { get; set; }
    public string? Resolution { get; set; }
    public decimal Cost { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
