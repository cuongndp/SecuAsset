namespace backend.Dtos.Assets;

public class AssetDto
{
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public string CategoryCode { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public int? LocationId { get; set; }
    public string? LocationName { get; set; }
    public int? DepartmentId { get; set; }
    public string? DepartmentName { get; set; }
    public int? AssignedUserId { get; set; }
    public string? AssignedUserName { get; set; }
    public string StatusCode { get; set; } = "IN_STOCK";
    public string StatusName { get; set; } = "Trong kho";
    public string? HandoverStatus { get; set; }
    public string? Brand { get; set; }
    public string? Model { get; set; }
    public string? SerialNumber { get; set; }
    public DateTime? PurchaseDate { get; set; }
    public decimal? PurchasePrice { get; set; }
    public DateTime? WarrantyUntil { get; set; }
    public DateTime? AssignedDate { get; set; }
    public string? ImageUrl { get; set; }
    public string? QrValue { get; set; }
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
}

public class AssetDetailDto : AssetDto
{
    public List<AssetHistoryDto> Histories { get; set; } = new();
}

public class AssetHistoryDto
{
    public int HistoryId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string? OldStatusCode { get; set; }
    public string? NewStatusCode { get; set; }
    public string? ActorName { get; set; }
    public DateTime ChangedAt { get; set; }
    public string? Note { get; set; }
}

public class AssetQrDto
{
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string? SerialNumber { get; set; }
    public string QrValue { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime IssuedAt { get; set; }
}

public class RegenerateQrRequest
{
    public string Reason { get; set; } = string.Empty;
}

public class QrScanResultDto
{
    public string Status { get; set; } = "VALID";
    public string Message { get; set; } = string.Empty;
    public int? QrCodeId { get; set; }
    public string QrValue { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime? IssuedAt { get; set; }
    public DateTime? RevokeAt { get; set; }
    public string? RevokeReason { get; set; }
    public bool CanOpenDetail { get; set; }
    public AssetDto? Asset { get; set; }
}
