using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.Returns;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Returns;

public class ReturnService : IReturnService
{
    private static readonly HashSet<string> AllowedConditions = new(StringComparer.OrdinalIgnoreCase)
    {
        "IN_STOCK", "MAINTENANCE", "BROKEN", "DISPOSED"
    };

    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public ReturnService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<ReturnDto>>> GetAllAsync(string? search = null, CancellationToken ct = default)
    {
        var q = _db.AssetReturns
            .AsNoTracking()
            .Where(r => !r.Asset.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var kw = search.Trim();
            q = q.Where(r =>
                r.ReturnCode.Contains(kw) ||
                r.Asset.AssetCode.Contains(kw) ||
                r.Asset.Name.Contains(kw) ||
                r.Reason.Contains(kw) ||
                (r.PreviousUser != null && r.PreviousUser.FullName.Contains(kw)));
        }

        var items = await q
            .OrderByDescending(r => r.ReturnDate)
            .ThenByDescending(r => r.ReturnId)
            .Select(r => new ReturnDto
            {
                ReturnId = r.ReturnId,
                ReturnCode = r.ReturnCode,
                AssetId = r.AssetId,
                AssetCode = r.Asset.AssetCode,
                AssetName = r.Asset.Name,
                PreviousUserId = r.PreviousUserId,
                PreviousUserName = r.PreviousUser != null ? r.PreviousUser.FullName : "—",
                ProcessedById = r.ProcessedById,
                ProcessedByName = r.ProcessedBy.FullName,
                ReturnLocationId = r.ReturnLocationId,
                ReturnLocationName = r.ReturnLocation != null ? r.ReturnLocation.LocationName : null,
                ReturnDate = r.ReturnDate,
                ConditionAfterReturn = r.ConditionAfterReturn,
                Reason = r.Reason,
                CreatedAt = r.CreatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<ReturnDto>>.Ok(items);
    }

    public async Task<ApiResponse<ReturnDto>> CreateAsync(CreateReturnRequest request, CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var processedById))
            return ApiResponse<ReturnDto>.Fail("Không xác định được người thực hiện thu hồi.", "UNAUTHORIZED");

        var actor = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == processedById && !u.IsDeleted, ct);
        if (actor is null)
            return ApiResponse<ReturnDto>.Fail("Tài khoản thực hiện không tồn tại.", "UNAUTHORIZED");

        var condition = request.ConditionAfterReturn.Trim().ToUpperInvariant();
        if (!AllowedConditions.Contains(condition))
            return ApiResponse<ReturnDto>.Fail("Tình trạng sau thu hồi không hợp lệ.", "INVALID_CONDITION");

        var asset = await _db.Assets
            .Include(a => a.Status)
            .Include(a => a.AssignedUser)
            .FirstOrDefaultAsync(a => a.AssetId == request.AssetId && !a.IsDeleted, ct);

        if (asset is null)
            return ApiResponse<ReturnDto>.Fail("Không tìm thấy tài sản cần thu hồi.", "NOT_FOUND");

        if (string.Equals(asset.Status.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<ReturnDto>.Fail("Tài sản đã thanh lý, không thể thu hồi.", "ASSET_DISPOSED");

        if (!asset.AssignedUserId.HasValue &&
            !string.Equals(asset.Status.StatusCode, "IN_USE", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<ReturnDto>.Fail("Tài sản hiện không ở trạng thái đang cấp phát.", "ASSET_NOT_ASSIGNED");
        }

        Location? returnLocation = null;
        if (request.ReturnLocationId.HasValue)
        {
            returnLocation = await _db.Locations
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.LocationId == request.ReturnLocationId.Value && !l.IsDeleted, ct);
            if (returnLocation is null)
                return ApiResponse<ReturnDto>.Fail("Vị trí lưu kho sau thu hồi không hợp lệ.", "INVALID_LOCATION");
        }

        var nextStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == condition, ct);
        if (nextStatus is null)
            return ApiResponse<ReturnDto>.Fail($"Không tìm thấy trạng thái {condition}.", "STATUS_MISSING");

        var now = DateTime.UtcNow;
        var nextNumber = (await _db.AssetReturns.CountAsync(ct)) + 1;
        var code = $"BB-TH-{nextNumber:D4}";
        while (await _db.AssetReturns.AnyAsync(r => r.ReturnCode == code, ct))
        {
            nextNumber++;
            code = $"BB-TH-{nextNumber:D4}";
        }

        var oldStatusId = asset.StatusId;
        var previousUserId = asset.AssignedUserId;
        var previousUserName = asset.AssignedUser?.FullName ?? "—";
        var reason = request.Reason.Trim();

        var record = new AssetReturn
        {
            ReturnCode = code,
            AssetId = asset.AssetId,
            PreviousUserId = previousUserId,
            ProcessedById = actor.UserId,
            ReturnLocationId = returnLocation?.LocationId ?? asset.LocationId,
            ReturnDate = now,
            ConditionAfterReturn = condition,
            Reason = reason,
            CreatedAt = now,
        };

        asset.StatusId = nextStatus.StatusId;
        asset.AssignedUserId = null;
        asset.DepartmentId = null;
        asset.AssignedDate = null;
        asset.HandoverStatus = null;
        if (returnLocation is not null)
            asset.LocationId = returnLocation.LocationId;
        asset.UpdatedAt = now;

        _db.AssetReturns.Add(record);
        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = asset.AssetId,
            EventType = "RETURN",
            OldStatusId = oldStatusId,
            NewStatusId = nextStatus.StatusId,
            ChangedBy = actor.UserId,
            ActorName = actor.FullName,
            ChangedAt = now,
            Note = $"Thu hồi từ {previousUserName} ({nextStatus.StatusName}) — Mã phiếu {code}. Lý do: {reason}",
        });

        if (previousUserId.HasValue)
        {
            _db.Notifications.Add(new Notification
            {
                TargetUserId = previousUserId.Value,
                Title = $"Đã thu hồi thiết bị {asset.AssetCode}",
                Message = $"{actor.FullName} đã hoàn tất thu hồi thiết bị {asset.Name} (Phiếu {code}).",
                Type = "info",
                IsRead = false,
                CreatedAt = now,
            });
        }

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "RETURN_ASSET",
            "Thu hồi tài sản",
            $"{code}: {asset.AssetCode} từ {previousUserName} ({condition})",
            "AssetReturns",
            record.ReturnId.ToString(),
            actorUserId: actor.UserId,
            actorName: actor.FullName,
            ct: ct);

        return ApiResponse<ReturnDto>.Ok(new ReturnDto
        {
            ReturnId = record.ReturnId,
            ReturnCode = record.ReturnCode,
            AssetId = asset.AssetId,
            AssetCode = asset.AssetCode,
            AssetName = asset.Name,
            PreviousUserId = previousUserId,
            PreviousUserName = previousUserName,
            ProcessedById = actor.UserId,
            ProcessedByName = actor.FullName,
            ReturnLocationId = record.ReturnLocationId,
            ReturnLocationName = returnLocation?.LocationName,
            ReturnDate = record.ReturnDate,
            ConditionAfterReturn = record.ConditionAfterReturn,
            Reason = record.Reason,
            CreatedAt = record.CreatedAt,
        }, $"Đã thu hồi tài sản {asset.AssetCode} ({code}) thành công");
    }
}
