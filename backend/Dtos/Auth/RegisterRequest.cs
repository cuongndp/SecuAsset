using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Auth
{
    public class RegisterRequest
    {
        [Required(ErrorMessage = "Vai trò không được để trống")]
        public string RoleCode { get; set; } = string.Empty;

        [Required(ErrorMessage = "Tên đăng nhập không được để trống")]
        [StringLength(50, MinimumLength = 3)]
        [RegularExpression(@"^[a-zA-Z0-9._]+$", ErrorMessage = "Chỉ dùng chữ, số, dấu chấm, gạch dưới")]
        public string Username { get; set; } = string.Empty;

        [Required(ErrorMessage = "Mật khẩu không được để trống")]
        [StringLength(128, MinimumLength = 8)]
        public string Password { get; set; } = string.Empty;

        [Required(ErrorMessage = "Vui lòng nhập lại mật khẩu")]
        [Compare(nameof(Password), ErrorMessage = "Mật khẩu nhập lại không khớp")]
        public string ConfirmPassword { get; set; } = string.Empty;

        [Required(ErrorMessage = "Họ và tên không được để trống")]
        [StringLength(150)]
        public string FullName { get; set; } = string.Empty;

        [MaxLength(30)]
        public string? EmployeeCode { get; set; }

        public int? DepartmentId { get; set; }

        [MaxLength(100)]
        public string? Position { get; set; }

        [EmailAddress(ErrorMessage = "Email không hợp lệ"), StringLength(150)]
        public string? Email { get; set; }

        [Phone(ErrorMessage = "Số điện thoại không hợp lệ"), StringLength(20)]
        public string? Phone { get; set; }
    }
}
