using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Users;

public class CreateUserRequest
{
    [Required(ErrorMessage = "Tên đăng nhập không được để trống")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Tên đăng nhập từ 3 đến 50 ký tự")]
    [RegularExpression(@"^[a-zA-Z0-9._]+$", ErrorMessage = "Chỉ dùng chữ, số, dấu chấm và gạch dưới")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mật khẩu không được để trống")]
    [StringLength(128, MinimumLength = 8, ErrorMessage = "Mật khẩu tối thiểu 8 ký tự")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập lại mật khẩu")]
    [Compare(nameof(Password), ErrorMessage = "Mật khẩu nhập lại không khớp")]
    public string ConfirmPassword { get; set; } = string.Empty;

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