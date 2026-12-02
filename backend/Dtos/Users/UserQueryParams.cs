namespace backend.Dtos.Users;

public class UserQueryParams
{
    
    public string? Search { get; set; }

    public string Role { get; set; } = "ALL";

    public string Status { get; set; } = "ALL";

    public int? DepartmentId { get; set; }
}