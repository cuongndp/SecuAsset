using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("AssetReturns")]
public class AssetReturn
{
    [Key] public int ReturnId { get; set; }
    [Required, MaxLength(30)] public string ReturnCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public int? PreviousUserId { get; set; }
    public int ProcessedById { get; set; }
    public int? ReturnLocationId { get; set; }
    public DateTime ReturnDate { get; set; } = DateTime.UtcNow;
    /// <summary>IN_STOCK, MAINTENANCE, BROKEN, DISPOSED.</summary>
    [Required, MaxLength(30)] public string ConditionAfterReturn { get; set; } = "IN_STOCK";
    [Required, MaxLength(500)] public string Reason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Asset Asset { get; set; } = null!;
    public User? PreviousUser { get; set; }
    public User ProcessedBy { get; set; } = null!;
    public Location? ReturnLocation { get; set; }
}
