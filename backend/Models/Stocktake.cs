using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("Stocktakes")]
public class Stocktake
{
    [Key] public int StocktakeId { get; set; }
    [Required, MaxLength(30)] public string StocktakeCode { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Title { get; set; } = string.Empty;
    public int AuditorId { get; set; }
    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;
    /// <summary>IN_PROGRESS, COMPLETED.</summary>
    [Required, MaxLength(20)] public string Status { get; set; } = "IN_PROGRESS";
    public DateTime? CompletedAt { get; set; }

    public User Auditor { get; set; } = null!;
    public ICollection<StocktakeItem> Items { get; set; } = new List<StocktakeItem>();
}
