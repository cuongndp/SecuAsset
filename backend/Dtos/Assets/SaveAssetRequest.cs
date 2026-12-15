using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Assets;

public class SaveAssetRequest
{
    [Required(ErrorMessage = "Vui lòng nhập mã tài sản")]
    [StringLength(30, MinimumLength = 2, ErrorMessage = "Mã tài sản từ 2 đến 30 ký tự")]
    public string AssetCode { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập tên tài sản")]
    [StringLength(200, MinimumLength = 2, ErrorMessage = "Tên tài sản từ 2 đến 200 ký tự")]
    public string Name { get; set; } = string.Empty;

    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn danh mục")]
    public int CategoryId { get; set; }

    public int? LocationId { get; set; }

    [StringLength(30)]
    public string StatusCode { get; set; } = "IN_STOCK";

    [StringLength(100)]
    public string? Brand { get; set; }

    [StringLength(100)]
    public string? Model { get; set; }

    [StringLength(80)]
    public string? SerialNumber { get; set; }

    public DateTime? PurchaseDate { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Giá trị tài sản phải >= 0")]
    public decimal? PurchasePrice { get; set; }

    public DateTime? WarrantyUntil { get; set; }

    [StringLength(500)]
    public string? ImageUrl { get; set; }

    [StringLength(1000)]
    public string? Description { get; set; }
}
