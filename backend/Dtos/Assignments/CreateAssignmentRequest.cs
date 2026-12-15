using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Assignments;

public class CreateAssignmentRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn tài sản cần cấp phát")]
    public int AssetId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn nhân viên nhận tài sản")]
    public int EmployeeId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn phòng ban")]
    public int DepartmentId { get; set; }

    public int? LocationId { get; set; }

    public DateTime? AssignedDate { get; set; }

    [StringLength(500, ErrorMessage = "Ghi chú tối đa 500 ký tự")]
    public string? Note { get; set; }
}
