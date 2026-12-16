using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Stocktakes;

public class CreateStocktakeRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên đợt kiểm kê")]
    [StringLength(200, ErrorMessage = "Tên đợt kiểm kê tối đa 200 ký tự")]
    public string Title { get; set; } = string.Empty;
}

public class UpdateStocktakeItemRequest
{
    public int? ActualLocationId { get; set; }

    [Required(ErrorMessage = "Vui lòng chọn tình trạng thực tế")]
    [StringLength(30)]
    public string ActualStatusCode { get; set; } = string.Empty;

    [StringLength(500)]
    public string? Note { get; set; }
}
