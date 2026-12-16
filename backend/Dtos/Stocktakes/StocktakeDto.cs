namespace backend.Dtos.Stocktakes;

public class StocktakeDto
{
    public int StocktakeId { get; set; }
    public string StocktakeCode { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int AuditorId { get; set; }
    public string AuditorName { get; set; } = string.Empty;
    public DateTime CreatedDate { get; set; }
    public string Status { get; set; } = "IN_PROGRESS";
    public DateTime? CompletedAt { get; set; }
    public List<StocktakeItemDto> Items { get; set; } = new();
}

public class StocktakeItemDto
{
    public int StocktakeItemId { get; set; }
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public int? ExpectedLocationId { get; set; }
    public string? ExpectedLocationName { get; set; }
    public int? ActualLocationId { get; set; }
    public string? ActualLocationName { get; set; }
    public string ExpectedStatusCode { get; set; } = string.Empty;
    public string ActualStatusCode { get; set; } = string.Empty;
    public string Result { get; set; } = "MATCH";
    public string? Note { get; set; }
}
