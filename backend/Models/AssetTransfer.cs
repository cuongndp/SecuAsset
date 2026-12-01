using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("AssetTransfers")]
public class AssetTransfer
{
    [Key] public int TransferId { get; set; }
    [Required, MaxLength(30)] public string TransferCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public int? FromLocationId { get; set; }
    public int ToLocationId { get; set; }
    public int? FromDepartmentId { get; set; }
    public int? ToDepartmentId { get; set; }
    public int ProcessedById { get; set; }
    public DateTime TransferDate { get; set; } = DateTime.UtcNow;
    [Required, MaxLength(500)] public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public Location? FromLocation { get; set; }
    public Location ToLocation { get; set; } = null!;
    public Department? FromDepartment { get; set; }
    public Department? ToDepartment { get; set; }
    public User ProcessedBy { get; set; } = null!;
}
