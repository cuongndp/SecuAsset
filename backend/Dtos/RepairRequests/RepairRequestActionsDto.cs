using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.RepairRequests;

public class CreateRepairRequestDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn thiết bị")]
    public int AssetId { get; set; }

    [StringLength(20)]
    public string RequestType { get; set; } = "DAMAGE";

    [Required(ErrorMessage = "Vui lòng chọn loại sự cố")]
    [StringLength(150, ErrorMessage = "Loại sự cố tối đa 150 ký tự")]
    public string IssueType { get; set; } = string.Empty;

    [StringLength(20)]
    public string Priority { get; set; } = "MEDIUM";

    [Required(ErrorMessage = "Vui lòng nhập mô tả chi tiết")]
    [StringLength(1000, ErrorMessage = "Mô tả tối đa 1000 ký tự")]
    public string Description { get; set; } = string.Empty;

    [StringLength(500)]
    public string? ImageUrl { get; set; }
}

public class UpdateRepairRequestStatusDto
{
    [Required(ErrorMessage = "Vui lòng chọn trạng thái xử lý")]
    [StringLength(20)]
    public string Status { get; set; } = string.Empty;

    [StringLength(500)]
    public string? ManagerNote { get; set; }

    [StringLength(1000)]
    public string? Resolution { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Chi phí phải >= 0")]
    public decimal? Cost { get; set; }
}
