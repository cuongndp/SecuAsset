namespace backend.Dtos.Locations;

public class LocationQueryParams
{
    /// <summary>Tìm theo mã vị trí, tên, tòa nhà hoặc phòng.</summary>
    public string? Search { get; set; }

    /// <summary>ALL hoặc tên loại khu vực (VD: Kho lưu trữ).</summary>
    public string AreaType { get; set; } = "ALL";

    /// <summary>ALL | ACTIVE | INACTIVE</summary>
    public string Status { get; set; } = "ALL";
}
