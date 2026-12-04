using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Users;

public class UpdateUserStatusRequest
{
    [Required(ErrorMessage = "Vui lòng truyền trạng thái")]
    [RegularExpression("^(ACTIVE|LOCKED)$", ErrorMessage = "Trạng thái chỉ nhận ACTIVE hoặc LOCKED")]
    public string Status { get; set; } = string.Empty;
}