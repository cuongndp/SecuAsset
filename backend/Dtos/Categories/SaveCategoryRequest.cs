using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Categories;

public class SaveCategoryRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mã danh mục.")]
    [MaxLength(30)]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tên danh mục.")]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tiền tố mã thiết bị.")]
    [MaxLength(15)]
    public string Prefix { get; set; } = string.Empty;

    [Range(1, 50, ErrorMessage = "Số năm khấu hao từ 1 đến 50.")]
    public int DepreciationYears { get; set; } = 5;

    [MaxLength(500)]
    public string? Description { get; set; }

    /// <summary>ACTIVE hoặc INACTIVE</summary>
    public string Status { get; set; } = "ACTIVE";
}
