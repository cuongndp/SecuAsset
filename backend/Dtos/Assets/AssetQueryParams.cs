namespace backend.Dtos.Assets;

public class AssetQueryParams
{
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public int? LocationId { get; set; }
    public string StatusCode { get; set; } = "ALL";
    public int? DepartmentId { get; set; }
}
