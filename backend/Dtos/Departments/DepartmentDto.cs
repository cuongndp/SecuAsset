namespace backend.Dtos.Departments;

public class DepartmentDto
{
    public int DepartmentId { get; set; }
    public string Code { get; set; } = string.Empty;        // map từ DepartmentCode
    public string Name { get; set; } = string.Empty;        // map từ DepartmentName
    public string? ManagerName { get; set; }
    public string? Phone { get; set; }
    public string? Location { get; set; }                   // map từ LocationNote
    public string? Description { get; set; }
    public string Status { get; set; } = "ACTIVE";          // IsActive ? "ACTIVE" : "INACTIVE"
    public int MemberCount { get; set; }                    // Users.Count(u => !u.IsDeleted)
}