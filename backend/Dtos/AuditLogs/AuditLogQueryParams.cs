namespace backend.Dtos.AuditLogs;

public class AuditLogQueryParams
{
    public string? Search { get; set; }
    public string ActorEmail { get; set; } = "ALL";
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}
