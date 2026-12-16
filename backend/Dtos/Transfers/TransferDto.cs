namespace backend.Dtos.Transfers;

public class TransferDto
{
    public int TransferId { get; set; }
    public string TransferCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public int? FromLocationId { get; set; }
    public string? FromLocationName { get; set; }
    public int ToLocationId { get; set; }
    public string ToLocationName { get; set; } = string.Empty;
    public int? FromDepartmentId { get; set; }
    public string? FromDepartmentName { get; set; }
    public int? ToDepartmentId { get; set; }
    public string? ToDepartmentName { get; set; }
    public int ProcessedById { get; set; }
    public string ProcessedByName { get; set; } = string.Empty;
    public DateTime TransferDate { get; set; }
    public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
