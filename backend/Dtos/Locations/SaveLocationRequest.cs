using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Locations;

public class SaveLocationRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mã vị trí.")]
    [MaxLength(30)]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tên vị trí.")]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tòa nhà / khu vực.")]
    [MaxLength(150)]
    public string Building { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? Floor { get; set; }

    [MaxLength(100)]
    public string? Room { get; set; }

    [MaxLength(50)]
    public string? AreaType { get; set; }

    [Range(1, 10000, ErrorMessage = "Sức chứa phải từ 1 đến 10000.")]
    public int Capacity { get; set; } = 20;

    public int? ParentId { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    /// <summary>ACTIVE hoặc INACTIVE</summary>
    public string Status { get; set; } = "ACTIVE";
}
