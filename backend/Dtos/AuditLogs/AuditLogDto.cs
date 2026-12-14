namespace backend.Dtos.AuditLogs;

public class AuditLogDto
{
    public long LogId { get; set; }
    public string ActorEmail { get; set; } = string.Empty;
    public string ActorName { get; set; } = string.Empty;
    public string RoleCode { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string Module { get; set; } = string.Empty;
    public string TargetSummary { get; set; } = string.Empty;
    public string? EntityName { get; set; }
    public string? EntityId { get; set; }
    public string IpAddress { get; set; } = string.Empty;
    public string Status { get; set; } = "SUCCESS";
    public DateTime CreatedAt { get; set; }
}
