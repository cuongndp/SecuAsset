using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Transfers;

public class CreateTransferRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn thiết bị cần điều chuyển")]
    public int AssetId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn vị trí mới")]
    public int ToLocationId { get; set; }

    public int? ToDepartmentId { get; set; }

    [Required(ErrorMessage = "Vui lòng nhập lý do điều chuyển")]
    [StringLength(500, ErrorMessage = "Lý do điều chuyển tối đa 500 ký tự")]
    public string Reason { get; set; } = string.Empty;
}
