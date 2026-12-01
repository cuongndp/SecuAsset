using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SecuAsset.Api.Models;

[Table("Departments")]
public class Department
{
    [Key] public int DepartmentId { get; set; }
    [Required, MaxLength(30)] public string DepartmentCode { get; set; } = string.Empty;
    [Required, MaxLength(150)] public string DepartmentName { get; set; } = string.Empty;
    [MaxLength(150)] public string? ManagerName { get; set; }
    [MaxLength(20)] public string? Phone { get; set; }
    [MaxLength(200)] public string? LocationNote { get; set; }
    [MaxLength(500)] public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<User> Users { get; set; } = new List<User>();
    public ICollection<Asset> Assets { get; set; } = new List<Asset>();
}
