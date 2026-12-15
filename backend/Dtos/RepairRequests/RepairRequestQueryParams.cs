namespace backend.Dtos.RepairRequests;

public class RepairRequestQueryParams
{
    public string? Search { get; set; }
    public string Status { get; set; } = "ALL";
}
