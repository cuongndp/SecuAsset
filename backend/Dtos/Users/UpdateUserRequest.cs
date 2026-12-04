using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Users;

public class UpdateUserRequest
{
    [Required(ErrorMessage = "Họ và tên không được để trống")]
    [MaxLength(150)]
    public string FullName { get; set; } = string.Empty;

    [MaxLength(30)]
    public string? EmployeeCode { get; set; }

    [Required(ErrorMessage = "Vui lòng chọn vai trò")]
    public string Role { get; set; } = "EMPLOYEE";

    public int? DepartmentId { get; set; }

    [MaxLength(100)]
    public string? Position { get; set; }

    [EmailAddress(ErrorMessage = "Email không hợp lệ"), MaxLength(150)]
    public string? Email { get; set; }

    [MaxLength(20)]
    public string? Phone { get; set; }

    /// <summary>ACTIVE hoặc LOCKED</summary>
    public string Status { get; set; } = "ACTIVE";
}