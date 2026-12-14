using backend.Dtos.AuditLogs;

namespace backend.Dtos.Dashboard;

public class AdminDashboardDto
{
    public int TotalUsers { get; set; }
    public int ActiveUsers { get; set; }
    public int LockedUsers { get; set; }
    public int TotalRoles { get; set; }
    public int TotalDepartments { get; set; }
    public int ActiveDepartments { get; set; }
    public List<RoleCountDto> UsersByRole { get; set; } = new();
    public List<ModuleActivityDto> ActivityByModule { get; set; } = new();
    public List<AuditLogDto> RecentLogs { get; set; } = new();
}

public class RoleCountDto
{
    public string RoleCode { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class ModuleActivityDto
{
    public string Module { get; set; } = string.Empty;
    public int Count { get; set; }
}
