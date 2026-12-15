using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.RepairRequests;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.RepairRequests;

public class RepairRequestService : IRepairRequestService
{
    private static readonly HashSet<string> AllowedRequestTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "DAMAGE", "MAINTENANCE", "REPAIR"
    };

    private static readonly HashSet<string> AllowedPriorities = new(StringComparer.OrdinalIgnoreCase)
    {
        "LOW", "MEDIUM", "HIGH", "URGENT"
    };

    private static readonly HashSet<string> AllowedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED"
    };

    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public RepairRequestService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<RepairRequestDto>>> GetAllAsync(
        RepairRequestQueryParams query,
        CancellationToken ct = default)
    {
        var http = _httpContextAccessor.HttpContext;
        var roleCode = http?.User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        var isEmployee = string.Equals(roleCode, "EMPLOYEE", StringComparison.OrdinalIgnoreCase);

        var q = _db.RepairRequests
            .AsNoTracking()
            .Where(r => !r.Asset.IsDeleted);

        if (isEmployee)
        {
            if (!int.TryParse(http?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var currentUserId))
                return ApiResponse<List<RepairRequestDto>>.Fail("Không xác định được người dùng.", "UNAUTHORIZED");
            q = q.Where(r => r.RequesterId == currentUserId);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(r =>
                r.RequestCode.Contains(kw) ||
                r.IssueType.Contains(kw) ||
                r.Asset.AssetCode.Contains(kw) ||
                r.Asset.Name.Contains(kw) ||
                r.Requester.FullName.Contains(kw) ||
                (r.Requester.Email != null && r.Requester.Email.Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(query.Status) &&
            !string.Equals(query.Status, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var st = query.Status.Trim().ToUpperInvariant();
            q = q.Where(r => r.Status == st);
        }

        var items = await q
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.RequestId)
            .Select(r => new RepairRequestDto
            {
                RequestId = r.RequestId,
                RequestCode = r.RequestCode,
                AssetId = r.AssetId,
                AssetCode = r.Asset.AssetCode,
                AssetName = r.Asset.Name,
                RequesterId = r.RequesterId,
                RequesterName = r.Requester.FullName,
                RequesterEmail = r.Requester.Email ?? r.Requester.Username,
                RequestType = r.RequestType,
                IssueType = r.IssueType,
                Priority = r.Priority,
                Description = r.Description,
                ImageUrl = r.ImageUrl,
                Status = r.Status,
                ManagerId = r.ManagerId,
                ManagerName = r.Manager != null ? r.Manager.FullName : null,
                ManagerNote = r.ManagerNote,
                Resolution = r.Resolution,
                Cost = r.Cost,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<RepairRequestDto>>.Ok(items);
    }

    public async Task<ApiResponse<RepairRequestDto>> CreateAsync(
        CreateRepairRequestDto request,
        CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var requesterId))
            return ApiResponse<RepairRequestDto>.Fail("Không xác định được người gửi yêu cầu.", "UNAUTHORIZED");

        var requester = await _db.Users
            .Include(u => u.Role)
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == requesterId && !u.IsDeleted && u.IsActive, ct);
        if (requester is null)
            return ApiResponse<RepairRequestDto>.Fail("Tài khoản không hợp lệ.", "UNAUTHORIZED");

        var reqType = string.IsNullOrWhiteSpace(request.RequestType)
            ? "DAMAGE"
            : request.RequestType.Trim().ToUpperInvariant();
        if (!AllowedRequestTypes.Contains(reqType))
            return ApiResponse<RepairRequestDto>.Fail("Loại yêu cầu không hợp lệ.", "INVALID_TYPE");

        var priority = string.IsNullOrWhiteSpace(request.Priority)
            ? "MEDIUM"
            : request.Priority.Trim().ToUpperInvariant();
        if (!AllowedPriorities.Contains(priority))
            return ApiResponse<RepairRequestDto>.Fail("Mức độ ưu tiên không hợp lệ.", "INVALID_PRIORITY");

        var asset = await _db.Assets
            .Include(a => a.Status)
            .FirstOrDefaultAsync(a => a.AssetId == request.AssetId && !a.IsDeleted, ct);
        if (asset is null)
            return ApiResponse<RepairRequestDto>.Fail("Không tìm thấy thiết bị.", "NOT_FOUND");

        if (string.Equals(asset.Status.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<RepairRequestDto>.Fail("Thiết bị đã thanh lý, không thể tạo yêu cầu sửa chữa.", "ASSET_DISPOSED");

        if (string.Equals(requester.Role.RoleCode, "EMPLOYEE", StringComparison.OrdinalIgnoreCase) &&
            asset.AssignedUserId != requester.UserId)
        {
            return ApiResponse<RepairRequestDto>.Fail("Bạn chỉ có thể gửi yêu cầu cho thiết bị đang được bàn giao cho mình.", "FORBIDDEN");
        }

        var now = DateTime.UtcNow;
        var nextNumber = (await _db.RepairRequests.CountAsync(ct)) + 1;
        var code = $"YC-{nextNumber:D4}";
        while (await _db.RepairRequests.AnyAsync(r => r.RequestCode == code, ct))
        {
            nextNumber++;
            code = $"YC-{nextNumber:D4}";
        }

        var imageUrl = SanitizeImageUrl(request.ImageUrl);
        var entity = new RepairRequest
        {
            RequestCode = code,
            AssetId = asset.AssetId,
            RequesterId = requester.UserId,
            RequestType = reqType,
            IssueType = request.IssueType.Trim(),
            Priority = priority,
            Description = request.Description.Trim(),
            ImageUrl = imageUrl,
            Status = "PENDING",
            Cost = 0,
            CreatedAt = now,
            UpdatedAt = now,
        };

        _db.RepairRequests.Add(entity);

        if (reqType == "DAMAGE")
        {
            var brokenStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == "BROKEN", ct);
            if (brokenStatus is not null && asset.StatusId != brokenStatus.StatusId)
            {
                var oldStatusId = asset.StatusId;
                asset.StatusId = brokenStatus.StatusId;
                asset.UpdatedAt = now;

                _db.AssetStatusHistories.Add(new AssetStatusHistory
                {
                    AssetId = asset.AssetId,
                    EventType = "DAMAGE",
                    OldStatusId = oldStatusId,
                    NewStatusId = brokenStatus.StatusId,
                    ChangedBy = requester.UserId,
                    ActorName = requester.FullName,
                    ChangedAt = now,
                    Note = $"Báo hỏng ({code}): {entity.IssueType}",
                });
            }
        }
        else
        {
            _db.AssetStatusHistories.Add(new AssetStatusHistory
            {
                AssetId = asset.AssetId,
                EventType = "REQUEST",
                OldStatusId = asset.StatusId,
                NewStatusId = asset.StatusId,
                ChangedBy = requester.UserId,
                ActorName = requester.FullName,
                ChangedAt = now,
                Note = $"Yêu cầu bảo trì/sửa chữa ({code}): {entity.IssueType}",
            });
        }

        _db.Notifications.Add(new Notification
        {
            TargetRoleCode = "MANAGER",
            Title = reqType == "DAMAGE" ? $"Báo hỏng thiết bị {asset.AssetCode}" : $"Yêu cầu sửa chữa {asset.AssetCode}",
            Message = $"{requester.FullName} vừa gửi phiếu {code}: {entity.IssueType}.",
            Type = reqType == "DAMAGE" || priority is "HIGH" or "URGENT" ? "warning" : "info",
            IsRead = false,
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_REPAIR_REQUEST",
            "Yêu cầu sửa chữa",
            $"{code}: {asset.AssetCode} — {entity.IssueType}",
            "RepairRequests",
            entity.RequestId.ToString(),
            status: reqType == "DAMAGE" ? "WARNING" : "SUCCESS",
            actorUserId: requester.UserId,
            actorName: requester.FullName,
            ct: ct);

        return ApiResponse<RepairRequestDto>.Ok(
            ToDto(entity, asset, requester, managerName: null),
            $"Đã gửi phiếu yêu cầu {code} thành công");
    }

    public async Task<ApiResponse<RepairRequestDto>> UpdateStatusAsync(
        int id,
        UpdateRepairRequestStatusDto request,
        CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var managerId))
            return ApiResponse<RepairRequestDto>.Fail("Không xác định được người xử lý.", "UNAUTHORIZED");

        var manager = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == managerId && !u.IsDeleted, ct);
        if (manager is null)
            return ApiResponse<RepairRequestDto>.Fail("Tài khoản quản lý không hợp lệ.", "UNAUTHORIZED");

        var nextStatus = request.Status.Trim().ToUpperInvariant();
        if (!AllowedStatuses.Contains(nextStatus))
            return ApiResponse<RepairRequestDto>.Fail("Trạng thái xử lý không hợp lệ.", "INVALID_STATUS");

        var entity = await _db.RepairRequests
            .Include(r => r.Asset).ThenInclude(a => a.Status)
            .Include(r => r.Requester)
            .FirstOrDefaultAsync(r => r.RequestId == id && !r.Asset.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<RepairRequestDto>.Fail("Không tìm thấy phiếu yêu cầu sửa chữa.", "NOT_FOUND");

        if (entity.Status is "COMPLETED" or "REJECTED")
            return ApiResponse<RepairRequestDto>.Fail("Phiếu yêu cầu này đã kết thúc xử lý.", "ALREADY_CLOSED");

        var now = DateTime.UtcNow;
        entity.Status = nextStatus;
        entity.ManagerId = manager.UserId;
        entity.UpdatedAt = now;

        if (!string.IsNullOrWhiteSpace(request.ManagerNote))
            entity.ManagerNote = request.ManagerNote.Trim();
        if (!string.IsNullOrWhiteSpace(request.Resolution))
            entity.Resolution = request.Resolution.Trim();
        if (request.Cost.HasValue)
            entity.Cost = request.Cost.Value;

        var asset = entity.Asset;
        var oldAssetStatusId = asset.StatusId;

        if (nextStatus == "IN_PROGRESS")
        {
            var mntStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == "MAINTENANCE", ct);
            if (mntStatus is not null && asset.StatusId != mntStatus.StatusId)
            {
                asset.StatusId = mntStatus.StatusId;
                asset.UpdatedAt = now;
            }

            _db.AssetStatusHistories.Add(new AssetStatusHistory
            {
                AssetId = asset.AssetId,
                EventType = "REQUEST_UPDATE",
                OldStatusId = oldAssetStatusId,
                NewStatusId = asset.StatusId,
                ChangedBy = manager.UserId,
                ActorName = manager.FullName,
                ChangedAt = now,
                Note = $"Đang xử lý yêu cầu {entity.RequestCode}: {entity.ManagerNote ?? entity.IssueType}",
            });

            await UpsertRepairMaintenanceRecordAsync(entity, manager.UserId, "IN_PROGRESS", now, ct);
        }
        else if (nextStatus == "COMPLETED")
        {
            if (asset.Status.StatusCode is "BROKEN" or "MAINTENANCE")
            {
                var restoreCode = asset.AssignedUserId.HasValue ? "IN_USE" : "IN_STOCK";
                var restoreStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == restoreCode, ct);
                if (restoreStatus is not null)
                {
                    asset.StatusId = restoreStatus.StatusId;
                    asset.UpdatedAt = now;
                }
            }

            _db.AssetStatusHistories.Add(new AssetStatusHistory
            {
                AssetId = asset.AssetId,
                EventType = "MAINTENANCE_DONE",
                OldStatusId = oldAssetStatusId,
                NewStatusId = asset.StatusId,
                ChangedBy = manager.UserId,
                ActorName = manager.FullName,
                ChangedAt = now,
                Note = $"Hoàn tất sửa chữa ({entity.RequestCode}): {entity.Resolution ?? "Đã khắc phục"}",
            });

            await UpsertRepairMaintenanceRecordAsync(entity, manager.UserId, "COMPLETED", now, ct);
        }
        else if (nextStatus == "REJECTED")
        {
            if (asset.Status.StatusCode == "BROKEN")
            {
                var hasOtherOpenDamage = await _db.RepairRequests.AnyAsync(
                    r => r.AssetId == asset.AssetId &&
                         r.RequestId != entity.RequestId &&
                         r.RequestType == "DAMAGE" &&
                         (r.Status == "PENDING" || r.Status == "APPROVED" || r.Status == "IN_PROGRESS"),
                    ct);

                if (!hasOtherOpenDamage)
                {
                    var restoreCode = asset.AssignedUserId.HasValue ? "IN_USE" : "IN_STOCK";
                    var restoreStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == restoreCode, ct);
                    if (restoreStatus is not null)
                    {
                        asset.StatusId = restoreStatus.StatusId;
                        asset.UpdatedAt = now;
                    }
                }
            }

            _db.AssetStatusHistories.Add(new AssetStatusHistory
            {
                AssetId = asset.AssetId,
                EventType = "REQUEST_UPDATE",
                OldStatusId = oldAssetStatusId,
                NewStatusId = asset.StatusId,
                ChangedBy = manager.UserId,
                ActorName = manager.FullName,
                ChangedAt = now,
                Note = $"Từ chối yêu cầu {entity.RequestCode}: {entity.ManagerNote ?? "Không đủ điều kiện xử lý"}",
            });
        }
        else
        {
            _db.AssetStatusHistories.Add(new AssetStatusHistory
            {
                AssetId = asset.AssetId,
                EventType = "REQUEST_UPDATE",
                OldStatusId = oldAssetStatusId,
                NewStatusId = asset.StatusId,
                ChangedBy = manager.UserId,
                ActorName = manager.FullName,
                ChangedAt = now,
                Note = $"Đã tiếp nhận yêu cầu {entity.RequestCode}",
            });
        }

        _db.Notifications.Add(new Notification
        {
            TargetUserId = entity.RequesterId,
            Title = $"Cập nhật phiếu {entity.RequestCode} ({asset.AssetCode})",
            Message = nextStatus switch
            {
                "APPROVED" => $"{manager.FullName} đã tiếp nhận phiếu yêu cầu của bạn.",
                "IN_PROGRESS" => $"{manager.FullName} đang xử lý sửa chữa thiết bị {asset.Name}.",
                "COMPLETED" => $"Yêu cầu {entity.RequestCode} đã hoàn tất: {entity.Resolution ?? "Đã xử lý xong"}.",
                "REJECTED" => $"Yêu cầu {entity.RequestCode} bị từ chối: {entity.ManagerNote ?? "Vui lòng kiểm tra lại"}.",
                _ => $"Phiếu {entity.RequestCode} vừa được cập nhật.",
            },
            Type = nextStatus == "REJECTED" ? "warning" : "info",
            IsRead = false,
            CreatedAt = now,
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "PROCESS_REPAIR_REQUEST",
            "Yêu cầu sửa chữa",
            $"{entity.RequestCode}: {asset.AssetCode} → {entity.Status}",
            "RepairRequests",
            entity.RequestId.ToString(),
            status: nextStatus == "REJECTED" ? "WARNING" : "SUCCESS",
            actorUserId: manager.UserId,
            actorName: manager.FullName,
            ct: ct);

        return ApiResponse<RepairRequestDto>.Ok(
            ToDto(entity, asset, entity.Requester, manager.FullName),
            $"Đã cập nhật trạng thái phiếu {entity.RequestCode}");
    }

    private async Task UpsertRepairMaintenanceRecordAsync(
        RepairRequest entity,
        int managerId,
        string recordStatus,
        DateTime now,
        CancellationToken ct)
    {
        var existing = await _db.MaintenanceRecords
            .FirstOrDefaultAsync(r => r.RepairRequestId == entity.RequestId, ct);

        if (existing is not null)
        {
            existing.Status = recordStatus;
            existing.Cost = entity.Cost;
            existing.Result = entity.Resolution ?? entity.ManagerNote;
            if (recordStatus == "COMPLETED")
                existing.CompletedAt = now;
            return;
        }

        var nextNum = (await _db.MaintenanceRecords.CountAsync(ct)) + 1;
        var recCode = $"MR-{nextNum:D4}";
        while (await _db.MaintenanceRecords.AnyAsync(r => r.RecordCode == recCode, ct))
        {
            nextNum++;
            recCode = $"MR-{nextNum:D4}";
        }

        _db.MaintenanceRecords.Add(new MaintenanceRecord
        {
            RecordCode = recCode,
            AssetId = entity.AssetId,
            RepairRequestId = entity.RequestId,
            Status = recordStatus,
            RecordType = "CORRECTIVE",
            Description = $"{entity.IssueType}: {entity.Description}",
            StartedAt = now,
            CompletedAt = recordStatus == "COMPLETED" ? now : null,
            Cost = entity.Cost,
            Result = entity.Resolution ?? entity.ManagerNote,
            CreatedBy = managerId,
            CreatedAt = now,
        });
    }

    private static string? SanitizeImageUrl(string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl)) return null;
        var trimmed = imageUrl.Trim();
        if (trimmed.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return null;
        return trimmed.Length <= 500 ? trimmed : null;
    }

    private static RepairRequestDto ToDto(RepairRequest r, Asset asset, User requester, string? managerName) => new()
    {
        RequestId = r.RequestId,
        RequestCode = r.RequestCode,
        AssetId = r.AssetId,
        AssetCode = asset.AssetCode,
        AssetName = asset.Name,
        RequesterId = r.RequesterId,
        RequesterName = requester.FullName,
        RequesterEmail = requester.Email ?? requester.Username,
        RequestType = r.RequestType,
        IssueType = r.IssueType,
        Priority = r.Priority,
        Description = r.Description,
        ImageUrl = r.ImageUrl,
        Status = r.Status,
        ManagerId = r.ManagerId,
        ManagerName = managerName,
        ManagerNote = r.ManagerNote,
        Resolution = r.Resolution,
        Cost = r.Cost,
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt,
    };
}
