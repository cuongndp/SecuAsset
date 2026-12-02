namespace backend.Dtos.Departments;

public class DepartmentQueryParams
{
    /// <summary>Tìm theo mã PB, tên phòng ban hoặc trưởng bộ phận.</summary>
    public string? Search { get; set; }

    /// <summary>ALL | ACTIVE | INACTIVE</summary>
    public string Status { get; set; } = "ALL";
}