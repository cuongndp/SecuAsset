using System.ComponentModel.DataAnnotations;

namespace backend.Dtos.Maintenance;

public class SaveMaintenanceRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Vui lòng chọn thiết bị cần bảo trì")]
    public int AssetId { get; set; }

    [Required(ErrorMessage = "Vui lòng nhập nội dung bảo trì")]
    [StringLength(200, ErrorMessage = "Nội dung bảo trì tối đa 200 ký tự")]
    public string Title { get; set; } = string.Empty;

    [StringLength(20)]
    public string MaintenanceType { get; set; } = "PREVENTIVE";

    public DateTime? ScheduledDate { get; set; }

    [StringLength(150)]
    public string? TechnicianName { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Chi phí phải >= 0")]
    public decimal Cost { get; set; }

    [StringLength(30)]
    public string Status { get; set; } = "SCHEDULED";

    [StringLength(1000)]
    public string? Notes { get; set; }
}

public class UpdateMaintenanceRequest
{
    [StringLength(200, ErrorMessage = "Nội dung bảo trì tối đa 200 ký tự")]
    public string? Title { get; set; }

    [StringLength(20)]
    public string? MaintenanceType { get; set; }

    public DateTime? ScheduledDate { get; set; }

    [StringLength(150)]
    public string? TechnicianName { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Chi phí phải >= 0")]
    public decimal? Cost { get; set; }

    [StringLength(30)]
    public string? Status { get; set; }

    [StringLength(1000)]
    public string? Notes { get; set; }
}
