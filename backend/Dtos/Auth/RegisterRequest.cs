using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Auth
{
    public class RegisterRequest
    {
        [Required(ErrorMessage = "Vai trò không được để trống")]
        public string RoleCode { get; set; }
        [Required(ErrorMessage = "Tên đăng nhập không được để trống")]
        [StringLength(50, MinimumLength = 3)]
        [RegularExpression(@"^[a-zA-Z0-9._]+$", ErrorMessage = "Chỉ dùng chữ, số, dấu chấm, gạch dưới")]
        public string   Username { get; set; }

        [Required(ErrorMessage = "Mật khẩu không được để trống")]
        [StringLength(128, MinimumLength = 8)]
        public string Password { get; set; } = string.Empty;

        [Required]
        [Compare(nameof(Password), ErrorMessage = "Mật khẩu nhập lại không khớp")]
        public string ConfirmPassword { get; set; } = string.Empty;

        [Required, StringLength(100)]
        public string FullName { get; set; } = string.Empty;

        [EmailAddress, StringLength(100)]
        public string? Email { get; set; }

        [Phone, StringLength(20)]
        public string? Phone { get; set; }
        public DateTime   CreatedAt { get; set; }
        public bool IsDeleted { get; set; } = true;
    }
}
