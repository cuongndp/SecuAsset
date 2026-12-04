namespace backend.Dtos.Categories;

public class CategoryDto
{
    public int CategoryId { get; set; }
    public string Code { get; set; } = string.Empty;        // CategoryCode
    public string Name { get; set; } = string.Empty;        // CategoryName
    public string Prefix { get; set; } = "AST";
    public int DepreciationYears { get; set; }
    public string? Description { get; set; }
    public string Status { get; set; } = "ACTIVE";          // IsActive ? "ACTIVE" : "INACTIVE"
    public int AssetCount { get; set; }
    public decimal TotalValue { get; set; }
    public int InUseCount { get; set; }
    public int InStockCount { get; set; }
    public int IssueCount { get; set; }
}