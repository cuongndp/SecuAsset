namespace backend.Dtos.Returns;

public class ReturnDto
{
    public int ReturnId { get; set; }
    public string ReturnCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public int? PreviousUserId { get; set; }
    public string PreviousUserName { get; set; } = "—";
    public int ProcessedById { get; set; }
    public string ProcessedByName { get; set; } = string.Empty;
    public int? ReturnLocationId { get; set; }
    public string? ReturnLocationName { get; set; }
    public DateTime ReturnDate { get; set; }
    public string ConditionAfterReturn { get; set; } = "IN_STOCK";
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
