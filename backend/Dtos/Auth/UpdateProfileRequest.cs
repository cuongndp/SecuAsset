using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Auth;

public class UpdateProfileRequest
{
    [Required(ErrorMessage = "Vui lòng nhập họ và tên")]
    [StringLength(150, ErrorMessage = "Họ và tên tối đa 150 ký tự")]
    public string FullName { get; set; } = string.Empty;

    [EmailAddress(ErrorMessage = "Email không hợp lệ"), StringLength(150)]
    public string? Email { get; set; }

    [StringLength(20, ErrorMessage = "Số điện thoại tối đa 20 ký tự")]
    public string? Phone { get; set; }
}
