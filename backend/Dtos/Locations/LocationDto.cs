namespace backend.Dtos.Locations;

public class LocationDto
{
    public int LocationId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Building { get; set; }
    public string? Floor { get; set; }
    public string? Room { get; set; }
    public string? AreaType { get; set; }
    public int Capacity { get; set; }
    public int? ParentId { get; set; }
    public string? Description { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public int AssetCount { get; set; }
}
