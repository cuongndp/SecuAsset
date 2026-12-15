namespace backend.Dtos.Departments;

public class DepartmentMemberDto
{
    public int UserId { get; set; }
    public string? EmployeeCode { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Position { get; set; }
    public int? DepartmentId { get; set; }
    public string Role { get; set; } = string.Empty;
    public string Status { get; set; } = "ACTIVE";
}