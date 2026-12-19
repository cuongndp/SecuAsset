namespace backend.Dtos.Users;

public class UserDto
{
    public int UserId { get; set; }
    public string? EmployeeCode { get; set; }
    public string Username { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Position { get; set; }
    public string Role { get; set; } = string.Empty;        
    public string RoleName { get; set; } = string.Empty;    
    public int? DepartmentId { get; set; }
    public string? DepartmentName { get; set; }             
    public string Status { get; set; } = "ACTIVE";
    public int FailedLoginCount { get; set; }
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; }
}