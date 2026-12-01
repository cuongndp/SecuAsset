using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Departments;

public class SaveDepartmentRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mã phòng ban.")]
    [MaxLength(30)]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tên phòng ban.")]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(150)]
    public string? ManagerName { get; set; }

    [MaxLength(20)]
    public string? Phone { get; set; }

    [MaxLength(200)]
    public string? Location { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    /// <summary>ACTIVE hoặc INACTIVE</summary>
    public string Status { get; set; } = "ACTIVE";
}