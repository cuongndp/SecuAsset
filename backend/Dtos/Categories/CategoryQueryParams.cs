namespace backend.Dtos.Categories;

public class CategoryQueryParams
{
    /// <summary>Tìm theo mã danh mục, tên, tiền tố hoặc mô tả.</summary>
    public string? Search { get; set; }

    /// <summary>ALL | ACTIVE | INACTIVE</summary>
    public string Status { get; set; } = "ALL";
}