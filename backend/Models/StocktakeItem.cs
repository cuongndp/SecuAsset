using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("StocktakeItems")]
public class StocktakeItem
{
    [Key] public int StocktakeItemId { get; set; }
    public int StocktakeId { get; set; }
    public int AssetId { get; set; }
    public int? ExpectedLocationId { get; set; }
    public int? ActualLocationId { get; set; }
    [Required, MaxLength(30)] public string ExpectedStatusCode { get; set; } = string.Empty;
    [Required, MaxLength(30)] public string ActualStatusCode { get; set; } = string.Empty;
    /// <summary>MATCH, MISMATCH_LOCATION, MISMATCH_STATUS, MISSING.</summary>
    [Required, MaxLength(30)] public string Result { get; set; } = "MATCH";
    [MaxLength(500)] public string? Note { get; set; }

    public Stocktake Stocktake { get; set; } = null!;
    public Asset Asset { get; set; } = null!;
    public Location? ExpectedLocation { get; set; }
    public Location? ActualLocation { get; set; }
}
