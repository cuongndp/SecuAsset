using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.Transfers;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Transfers;

public class TransferService : ITransferService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public TransferService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<TransferDto>>> GetAllAsync(string? search = null, CancellationToken ct = default)
    {
        var q = _db.AssetTransfers
            .AsNoTracking()
            .Where(t => !t.Asset.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var kw = search.Trim();
            q = q.Where(t =>
                t.TransferCode.Contains(kw) ||
                t.Asset.AssetCode.Contains(kw) ||
                t.Asset.Name.Contains(kw) ||
                t.Reason.Contains(kw) ||
                t.ToLocation.LocationName.Contains(kw));
        }

        var items = await q
            .OrderByDescending(t => t.TransferDate)
            .ThenByDescending(t => t.TransferId)
            .Select(t => new TransferDto
            {
                TransferId = t.TransferId,
                TransferCode = t.TransferCode,
                AssetId = t.AssetId,
                AssetCode = t.Asset.AssetCode,
                AssetName = t.Asset.Name,
                FromLocationId = t.FromLocationId,
                FromLocationName = t.FromLocation != null ? t.FromLocation.LocationName : null,
                ToLocationId = t.ToLocationId,
                ToLocationName = t.ToLocation.LocationName,
                FromDepartmentId = t.FromDepartmentId,
                FromDepartmentName = t.FromDepartment != null ? t.FromDepartment.DepartmentName : null,
                ToDepartmentId = t.ToDepartmentId,
                ToDepartmentName = t.ToDepartment != null ? t.ToDepartment.DepartmentName : null,
                ProcessedById = t.ProcessedById,
                ProcessedByName = t.ProcessedBy.FullName,
                TransferDate = t.TransferDate,
                Reason = t.Reason,
                CreatedAt = t.CreatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<TransferDto>>.Ok(items);
    }

    public async Task<ApiResponse<TransferDto>> CreateAsync(CreateTransferRequest request, CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var processedById))
            return ApiResponse<TransferDto>.Fail("Không xác định được người thực hiện điều chuyển.", "UNAUTHORIZED");

        var actor = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == processedById && !u.IsDeleted, ct);
        if (actor is null)
            return ApiResponse<TransferDto>.Fail("Tài khoản thực hiện không tồn tại.", "UNAUTHORIZED");

        var asset = await _db.Assets
            .Include(a => a.Status)
            .Include(a => a.Location)
            .Include(a => a.Department)
            .FirstOrDefaultAsync(a => a.AssetId == request.AssetId && !a.IsDeleted, ct);

        if (asset is null)
            return ApiResponse<TransferDto>.Fail("Không tìm thấy thiết bị cần điều chuyển.", "NOT_FOUND");

        if (string.Equals(asset.Status.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<TransferDto>.Fail("Không thể điều chuyển thiết bị đã thanh lý.", "ASSET_DISPOSED");

        var toLocation = await _db.Locations
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.LocationId == request.ToLocationId && !l.IsDeleted, ct);
        if (toLocation is null)
            return ApiResponse<TransferDto>.Fail("Vị trí đích không tồn tại.", "INVALID_LOCATION");

        Department? toDepartment = null;
        if (request.ToDepartmentId.HasValue)
        {
            toDepartment = await _db.Departments
                .AsNoTracking()
                .FirstOrDefaultAsync(d => d.DepartmentId == request.ToDepartmentId.Value && !d.IsDeleted, ct);
            if (toDepartment is null)
                return ApiResponse<TransferDto>.Fail("Phòng ban tiếp nhận không hợp lệ.", "INVALID_DEPARTMENT");
        }

        if (asset.LocationId == request.ToLocationId && asset.DepartmentId == request.ToDepartmentId)
        {
            return ApiResponse<TransferDto>.Fail(
                "Vị trí và phòng ban đích đang trùng với vị trí hiện tại của thiết bị.",
                "NO_CHANGE");
        }

        var now = DateTime.UtcNow;
        var nextNumber = (await _db.AssetTransfers.CountAsync(ct)) + 1;
        var code = $"BB-DC-{nextNumber:D4}";
        while (await _db.AssetTransfers.AnyAsync(t => t.TransferCode == code, ct))
        {
            nextNumber++;
            code = $"BB-DC-{nextNumber:D4}";
        }

        var fromLocationId = asset.LocationId;
        var fromLocationName = asset.Location?.LocationName;
        var fromDepartmentId = asset.DepartmentId;
        var fromDepartmentName = asset.Department?.DepartmentName;
        var reason = request.Reason.Trim();

        var transfer = new AssetTransfer
        {
            TransferCode = code,
            AssetId = asset.AssetId,
            FromLocationId = fromLocationId,
            ToLocationId = toLocation.LocationId,
            FromDepartmentId = fromDepartmentId,
            ToDepartmentId = toDepartment?.DepartmentId,
            ProcessedById = actor.UserId,
            TransferDate = now,
            Reason = reason,
            CreatedAt = now,
        };

        asset.LocationId = toLocation.LocationId;
        asset.DepartmentId = toDepartment?.DepartmentId;
        asset.UpdatedAt = now;

        _db.AssetTransfers.Add(transfer);
        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = asset.AssetId,
            EventType = "TRANSFER",
            OldStatusId = asset.StatusId,
            NewStatusId = asset.StatusId,
            ChangedBy = actor.UserId,
            ActorName = actor.FullName,
            ChangedAt = now,
            Note = $"Điều chuyển tới {toLocation.LocationName}" +
                   (toDepartment is not null ? $" ({toDepartment.DepartmentName})" : " (Kho trung tâm)") +
                   $" — Mã phiếu {code}. Lý do: {reason}",
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "TRANSFER_ASSET",
            "Điều chuyển tài sản",
            $"{code}: {asset.AssetCode} → {toLocation.LocationName}",
            "AssetTransfers",
            transfer.TransferId.ToString(),
            actorUserId: actor.UserId,
            actorName: actor.FullName,
            ct: ct);

        return ApiResponse<TransferDto>.Ok(new TransferDto
        {
            TransferId = transfer.TransferId,
            TransferCode = transfer.TransferCode,
            AssetId = asset.AssetId,
            AssetCode = asset.AssetCode,
            AssetName = asset.Name,
            FromLocationId = fromLocationId,
            FromLocationName = fromLocationName,
            ToLocationId = toLocation.LocationId,
            ToLocationName = toLocation.LocationName,
            FromDepartmentId = fromDepartmentId,
            FromDepartmentName = fromDepartmentName,
            ToDepartmentId = toDepartment?.DepartmentId,
            ToDepartmentName = toDepartment?.DepartmentName,
            ProcessedById = actor.UserId,
            ProcessedByName = actor.FullName,
            TransferDate = transfer.TransferDate,
            Reason = transfer.Reason,
            CreatedAt = transfer.CreatedAt,
        }, $"Đã lập lệnh điều chuyển {code} thành công");
    }
}
