using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Returns;

public class CreateReturnRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn tài sản cần thu hồi")]
    public int AssetId { get; set; }

    [Required(ErrorMessage = "Vui lòng chọn tình trạng sau thu hồi")]
    [StringLength(30)]
    public string ConditionAfterReturn { get; set; } = "IN_STOCK";

    public int? ReturnLocationId { get; set; }

    [Required(ErrorMessage = "Vui lòng nhập lý do thu hồi tài sản")]
    [StringLength(500, ErrorMessage = "Lý do thu hồi tối đa 500 ký tự")]
    public string Reason { get; set; } = string.Empty;
}
