namespace backend.Dtos.Maintenance;

public class MaintenanceQueryParams
{
    public string? Search { get; set; }
    public string Status { get; set; } = "ALL";
}
