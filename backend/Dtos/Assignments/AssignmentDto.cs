namespace backend.Dtos.Assignments;

public class AssignmentDto
{
    public int AssignmentId { get; set; }
    public string AssignmentCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string? AssetModel { get; set; }
    public string? AssetSerial { get; set; }
    public int EmployeeId { get; set; }
    public string EmployeeName { get; set; } = string.Empty;
    public int DepartmentId { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public int? LocationId { get; set; }
    public string? LocationName { get; set; }
    public int AssignedById { get; set; }
    public string AssignedByName { get; set; } = string.Empty;
    public DateTime AssignedDate { get; set; }
    public string HandoverStatus { get; set; } = "PENDING_CONFIRM";
    public DateTime? ConfirmedAt { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }
}
