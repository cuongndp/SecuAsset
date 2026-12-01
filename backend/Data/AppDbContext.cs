using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Models;

namespace SecuAsset.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<User> Users => Set<User>();
    public DbSet<UserSession> UserSessions => Set<UserSession>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Location> Locations => Set<Location>();
    public DbSet<AssetStatus> AssetStatuses => Set<AssetStatus>();
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<QrCode> QRCodes => Set<QrCode>();
    public DbSet<AssetStatusHistory> AssetStatusHistories => Set<AssetStatusHistory>();
    public DbSet<AssetAssignment> AssetAssignments => Set<AssetAssignment>();
    public DbSet<AssetReturn> AssetReturns => Set<AssetReturn>();
    public DbSet<AssetTransfer> AssetTransfers => Set<AssetTransfer>();
    public DbSet<MaintenanceSchedule> MaintenanceSchedules => Set<MaintenanceSchedule>();
    public DbSet<MaintenanceRecord> MaintenanceRecords => Set<MaintenanceRecord>();
    public DbSet<RepairRequest> RepairRequests => Set<RepairRequest>();
    public DbSet<Stocktake> Stocktakes => Set<Stocktake>();
    public DbSet<StocktakeItem> StocktakeItems => Set<StocktakeItem>();
    public DbSet<Attachment> Attachments => Set<Attachment>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<RolePermission>().HasKey(x => new { x.RoleId, x.PermissionId });

        // Unique indexes
        b.Entity<Role>().HasIndex(x => x.RoleCode).IsUnique();
        b.Entity<Permission>().HasIndex(x => x.PermissionCode).IsUnique();
        b.Entity<Department>().HasIndex(x => x.DepartmentCode).IsUnique();
        b.Entity<User>().HasIndex(x => x.Username).IsUnique();
        b.Entity<User>().HasIndex(x => x.Email).IsUnique().HasFilter("[Email] IS NOT NULL");
        b.Entity<User>().HasIndex(x => x.EmployeeCode).IsUnique().HasFilter("[EmployeeCode] IS NOT NULL");
        b.Entity<UserSession>().HasIndex(x => x.RefreshTokenHash).IsUnique();
        b.Entity<Category>().HasIndex(x => x.CategoryCode).IsUnique();
        b.Entity<Location>().HasIndex(x => x.LocationCode).IsUnique();
        b.Entity<AssetStatus>().HasIndex(x => x.StatusCode).IsUnique();
        b.Entity<Asset>().HasIndex(x => x.AssetCode).IsUnique();
        b.Entity<Asset>().HasIndex(x => x.SerialNumber).IsUnique().HasFilter("[SerialNumber] IS NOT NULL");
        b.Entity<QrCode>().HasIndex(x => x.QRValue).IsUnique();
        b.Entity<AssetAssignment>().HasIndex(x => x.AssignmentCode).IsUnique();
        b.Entity<AssetReturn>().HasIndex(x => x.ReturnCode).IsUnique();
        b.Entity<AssetTransfer>().HasIndex(x => x.TransferCode).IsUnique();
        b.Entity<MaintenanceSchedule>().HasIndex(x => x.MaintenanceCode).IsUnique().HasFilter("[MaintenanceCode] IS NOT NULL");
        b.Entity<MaintenanceRecord>().HasIndex(x => x.RecordCode).IsUnique().HasFilter("[RecordCode] IS NOT NULL");
        b.Entity<RepairRequest>().HasIndex(x => x.RequestCode).IsUnique();
        b.Entity<Stocktake>().HasIndex(x => x.StocktakeCode).IsUnique();

        // Users <-> Departments
        b.Entity<User>()
            .HasOne(x => x.Department).WithMany(d => d.Users)
            .HasForeignKey(x => x.DepartmentId)
            .OnDelete(DeleteBehavior.Restrict);

        // Locations self-reference
        b.Entity<Location>()
            .HasOne(x => x.Parent).WithMany(x => x.Children)
            .HasForeignKey(x => x.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        // Assets relationships
        b.Entity<Asset>().HasOne(x => x.Category).WithMany(x => x.Assets)
            .HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Asset>().HasOne(x => x.Location).WithMany(x => x.Assets)
            .HasForeignKey(x => x.LocationId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Asset>().HasOne(x => x.Status).WithMany(x => x.Assets)
            .HasForeignKey(x => x.StatusId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Asset>().HasOne(x => x.Department).WithMany(x => x.Assets)
            .HasForeignKey(x => x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Asset>().HasOne(x => x.AssignedUser).WithMany()
            .HasForeignKey(x => x.AssignedUserId).OnDelete(DeleteBehavior.Restrict);

        // AssetStatusHistories
        b.Entity<AssetStatusHistory>().HasOne(x => x.OldStatus).WithMany()
            .HasForeignKey(x => x.OldStatusId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetStatusHistory>().HasOne(x => x.NewStatus).WithMany()
            .HasForeignKey(x => x.NewStatusId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetStatusHistory>().HasOne(x => x.ChangedByUser).WithMany()
            .HasForeignKey(x => x.ChangedBy).OnDelete(DeleteBehavior.Restrict);

        // AssetAssignments
        b.Entity<AssetAssignment>().HasOne(x => x.Asset).WithMany(a => a.Assignments)
            .HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetAssignment>().HasOne(x => x.Employee).WithMany()
            .HasForeignKey(x => x.EmployeeId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetAssignment>().HasOne(x => x.Department).WithMany()
            .HasForeignKey(x => x.DepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetAssignment>().HasOne(x => x.Location).WithMany()
            .HasForeignKey(x => x.LocationId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetAssignment>().HasOne(x => x.AssignedBy).WithMany()
            .HasForeignKey(x => x.AssignedById).OnDelete(DeleteBehavior.Restrict);

        // AssetReturns
        b.Entity<AssetReturn>().HasOne(x => x.Asset).WithMany(a => a.Returns)
            .HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetReturn>().HasOne(x => x.PreviousUser).WithMany()
            .HasForeignKey(x => x.PreviousUserId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetReturn>().HasOne(x => x.ProcessedBy).WithMany()
            .HasForeignKey(x => x.ProcessedById).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetReturn>().HasOne(x => x.ReturnLocation).WithMany()
            .HasForeignKey(x => x.ReturnLocationId).OnDelete(DeleteBehavior.Restrict);

        // AssetTransfers
        b.Entity<AssetTransfer>().HasOne(x => x.Asset).WithMany(a => a.Transfers)
            .HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetTransfer>().HasOne(x => x.FromLocation).WithMany()
            .HasForeignKey(x => x.FromLocationId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetTransfer>().HasOne(x => x.ToLocation).WithMany()
            .HasForeignKey(x => x.ToLocationId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetTransfer>().HasOne(x => x.FromDepartment).WithMany()
            .HasForeignKey(x => x.FromDepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetTransfer>().HasOne(x => x.ToDepartment).WithMany()
            .HasForeignKey(x => x.ToDepartmentId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<AssetTransfer>().HasOne(x => x.ProcessedBy).WithMany()
            .HasForeignKey(x => x.ProcessedById).OnDelete(DeleteBehavior.Restrict);

        // RepairRequests
        b.Entity<RepairRequest>().HasOne(x => x.Asset).WithMany(a => a.RepairRequests)
            .HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<RepairRequest>().HasOne(x => x.Requester).WithMany()
            .HasForeignKey(x => x.RequesterId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<RepairRequest>().HasOne(x => x.Manager).WithMany()
            .HasForeignKey(x => x.ManagerId).OnDelete(DeleteBehavior.Restrict);

        // Stocktakes & StocktakeItems
        b.Entity<Stocktake>().HasOne(x => x.Auditor).WithMany()
            .HasForeignKey(x => x.AuditorId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<StocktakeItem>().HasOne(x => x.Stocktake).WithMany(s => s.Items)
            .HasForeignKey(x => x.StocktakeId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<StocktakeItem>().HasOne(x => x.Asset).WithMany(a => a.StocktakeItems)
            .HasForeignKey(x => x.AssetId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<StocktakeItem>().HasOne(x => x.ExpectedLocation).WithMany()
            .HasForeignKey(x => x.ExpectedLocationId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<StocktakeItem>().HasOne(x => x.ActualLocation).WithMany()
            .HasForeignKey(x => x.ActualLocationId).OnDelete(DeleteBehavior.Restrict);

        // Maintenance, Attachments, Notifications
        b.Entity<MaintenanceSchedule>().HasOne(x => x.AssignedUser).WithMany()
            .HasForeignKey(x => x.AssignedTo).OnDelete(DeleteBehavior.Restrict);
        b.Entity<MaintenanceRecord>().HasOne(x => x.RepairRequest).WithMany()
            .HasForeignKey(x => x.RepairRequestId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Attachment>().HasOne(x => x.Uploader).WithMany()
            .HasForeignKey(x => x.UploadedBy).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Attachment>().HasOne(x => x.RepairRequest).WithMany(r => r.Attachments)
            .HasForeignKey(x => x.RepairRequestId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Notification>().HasOne(x => x.TargetUser).WithMany()
            .HasForeignKey(x => x.TargetUserId).OnDelete(DeleteBehavior.Restrict);

        // Default values
        b.Entity<Department>().Property(x => x.IsActive).HasDefaultValue(true);
        b.Entity<Department>().Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        b.Entity<User>().Property(x => x.IsActive).HasDefaultValue(true);
        b.Entity<User>().Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        b.Entity<Category>().Property(x => x.Prefix).HasDefaultValue("AST");
        b.Entity<Category>().Property(x => x.DepreciationYears).HasDefaultValue(5);
        b.Entity<Category>().Property(x => x.IsActive).HasDefaultValue(true);
        b.Entity<Location>().Property(x => x.Capacity).HasDefaultValue(20);
        b.Entity<Location>().Property(x => x.IsActive).HasDefaultValue(true);
        b.Entity<Asset>().Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        b.Entity<AssetStatus>().Property(x => x.IsActive).HasDefaultValue(true);
        b.Entity<AssetStatus>().Property(x => x.Tone).HasDefaultValue("slate");
        b.Entity<AssetStatusHistory>().Property(x => x.EventType).HasDefaultValue("UPDATE");
        b.Entity<MaintenanceRecord>().Property(x => x.Status).HasDefaultValue("SCHEDULED");
        b.Entity<AuditLog>().Property(x => x.CreatedAt).HasDefaultValueSql("SYSUTCDATETIME()");
        b.Entity<AuditLog>().Property(x => x.Status).HasDefaultValue("SUCCESS");
    }
}
