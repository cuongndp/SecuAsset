using System.Security.Claims;
using backend.Dtos.Assets;
using backend.Dtos.Common;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Assets;

public class AssetService : IAssetService
{
    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public AssetService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<AssetDto>>> GetAllAsync(AssetQueryParams query, CancellationToken ct = default)
    {
        var q = _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(a =>
                a.AssetCode.Contains(kw) ||
                a.Name.Contains(kw) ||
                (a.SerialNumber != null && a.SerialNumber.Contains(kw)) ||
                (a.Brand != null && a.Brand.Contains(kw)) ||
                (a.Model != null && a.Model.Contains(kw)));
        }

        if (query.CategoryId.HasValue)
            q = q.Where(a => a.CategoryId == query.CategoryId.Value);

        if (query.LocationId.HasValue)
            q = q.Where(a => a.LocationId == query.LocationId.Value);

        if (query.DepartmentId.HasValue)
            q = q.Where(a => a.DepartmentId == query.DepartmentId.Value);

        if (!string.IsNullOrWhiteSpace(query.StatusCode) &&
            !string.Equals(query.StatusCode, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var st = query.StatusCode.Trim().ToUpperInvariant();
            q = q.Where(a => a.Status.StatusCode == st);
        }

        var items = await q
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.AssetId)
            .Select(a => new AssetDto
            {
                AssetId = a.AssetId,
                AssetCode = a.AssetCode,
                Name = a.Name,
                CategoryId = a.CategoryId,
                CategoryCode = a.Category.CategoryCode,
                CategoryName = a.Category.CategoryName,
                LocationId = a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : null,
                DepartmentId = a.DepartmentId,
                DepartmentName = a.Department != null ? a.Department.DepartmentName : null,
                AssignedUserId = a.AssignedUserId,
                AssignedUserName = a.AssignedUser != null ? a.AssignedUser.FullName : null,
                StatusCode = a.Status.StatusCode,
                StatusName = a.Status.StatusName,
                HandoverStatus = a.HandoverStatus,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                PurchasePrice = a.PurchasePrice,
                WarrantyUntil = a.WarrantyUntil,
                AssignedDate = a.AssignedDate,
                ImageUrl = a.ImageUrl,
                QrValue = a.QrCodes
                    .Where(qr => qr.IsActive)
                    .OrderByDescending(qr => qr.IssuedAt)
                    .Select(qr => qr.QRValue)
                    .FirstOrDefault(),
                Description = a.Description,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
            })
            .ToListAsync(ct);

        return ApiResponse<List<AssetDto>>.Ok(items);
    }

    public async Task<ApiResponse<AssetDetailDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var dto = await LoadDetailDtoAsync(id, ct);
        if (dto is null)
            return ApiResponse<AssetDetailDto>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        return ApiResponse<AssetDetailDto>.Ok(dto);
    }

    public async Task<ApiResponse<AssetDetailDto>> CreateAsync(SaveAssetRequest request, CancellationToken ct = default)
    {
        var code = request.AssetCode.Trim().ToUpperInvariant();
        var serial = NullIfWhiteSpace(request.SerialNumber);

        var codeExists = await _db.Assets.AnyAsync(a => a.AssetCode == code, ct);
        if (codeExists)
            return ApiResponse<AssetDetailDto>.Fail("Mã tài sản đã tồn tại trong hệ thống.", "DUPLICATE_CODE");

        if (serial is not null)
        {
            var serialExists = await _db.Assets.AnyAsync(a => a.SerialNumber == serial, ct);
            if (serialExists)
                return ApiResponse<AssetDetailDto>.Fail("Số Serial Number đã tồn tại trong hệ thống.", "DUPLICATE_SERIAL");
        }

        var catExists = await _db.Categories.AnyAsync(c => c.CategoryId == request.CategoryId && !c.IsDeleted, ct);
        if (!catExists)
            return ApiResponse<AssetDetailDto>.Fail("Danh mục thiết bị không hợp lệ.", "INVALID_CATEGORY");

        if (request.LocationId.HasValue)
        {
            var locExists = await _db.Locations.AnyAsync(l => l.LocationId == request.LocationId.Value && !l.IsDeleted, ct);
            if (!locExists)
                return ApiResponse<AssetDetailDto>.Fail("Vị trí lưu trữ không hợp lệ.", "INVALID_LOCATION");
        }

        var statusCode = string.IsNullOrWhiteSpace(request.StatusCode)
            ? "IN_STOCK"
            : request.StatusCode.Trim().ToUpperInvariant();

        var status = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == statusCode, ct);
        if (status is null)
            return ApiResponse<AssetDetailDto>.Fail("Trạng thái tài sản không hợp lệ.", "INVALID_STATUS");

        var (actorUserId, actorName) = await ResolveCurrentActorAsync(ct);
        var now = DateTime.UtcNow;

        var entity = new Asset
        {
            AssetCode = code,
            Name = request.Name.Trim(),
            CategoryId = request.CategoryId,
            LocationId = request.LocationId,
            StatusId = status.StatusId,
            Brand = NullIfWhiteSpace(request.Brand),
            Model = NullIfWhiteSpace(request.Model),
            SerialNumber = serial,
            PurchaseDate = request.PurchaseDate,
            PurchasePrice = request.PurchasePrice,
            WarrantyUntil = request.WarrantyUntil,
            ImageUrl = SanitizeImageUrl(request.ImageUrl),
            Description = NullIfWhiteSpace(request.Description),
            IsDeleted = false,
            CreatedAt = now,
            CreatedBy = actorUserId,
        };

        var qrValue = await BuildUniqueQrValueAsync(code, serial, excludeAssetId: null, ct);
        entity.QrCodes.Add(new QrCode
        {
            QRValue = qrValue,
            IsActive = true,
            IssuedAt = now,
        });

        entity.StatusHistories.Add(new AssetStatusHistory
        {
            EventType = "RECEIVE",
            OldStatusId = null,
            NewStatusId = status.StatusId,
            ChangedBy = actorUserId,
            ActorName = actorName,
            ChangedAt = now,
            Note = "Tiếp nhận tài sản mới vào hệ thống",
        });

        _db.Assets.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_ASSET",
            "Quản lý tài sản",
            $"{entity.AssetCode} — {entity.Name}",
            "Assets",
            entity.AssetId.ToString(),
            actorUserId: actorUserId,
            actorName: actorName,
            ct: ct);

        var detail = await LoadDetailDtoAsync(entity.AssetId, ct);
        return ApiResponse<AssetDetailDto>.Ok(detail!, "Đã thêm tài sản thành công");
    }

    public async Task<ApiResponse<AssetDetailDto>> UpdateAsync(int id, SaveAssetRequest request, CancellationToken ct = default)
    {
        var entity = await _db.Assets
            .Include(a => a.Status)
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == id && !a.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<AssetDetailDto>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        var code = request.AssetCode.Trim().ToUpperInvariant();
        var serial = NullIfWhiteSpace(request.SerialNumber);

        var codeExists = await _db.Assets.AnyAsync(a => a.AssetCode == code && a.AssetId != id, ct);
        if (codeExists)
            return ApiResponse<AssetDetailDto>.Fail("Mã tài sản đã tồn tại trong hệ thống.", "DUPLICATE_CODE");

        if (serial is not null)
        {
            var serialExists = await _db.Assets.AnyAsync(a => a.SerialNumber == serial && a.AssetId != id, ct);
            if (serialExists)
                return ApiResponse<AssetDetailDto>.Fail("Số Serial Number đã tồn tại trong hệ thống.", "DUPLICATE_SERIAL");
        }

        var catExists = await _db.Categories.AnyAsync(c => c.CategoryId == request.CategoryId && !c.IsDeleted, ct);
        if (!catExists)
            return ApiResponse<AssetDetailDto>.Fail("Danh mục thiết bị không hợp lệ.", "INVALID_CATEGORY");

        if (request.LocationId.HasValue)
        {
            var locExists = await _db.Locations.AnyAsync(l => l.LocationId == request.LocationId.Value && !l.IsDeleted, ct);
            if (!locExists)
                return ApiResponse<AssetDetailDto>.Fail("Vị trí lưu trữ không hợp lệ.", "INVALID_LOCATION");
        }

        var statusCode = string.IsNullOrWhiteSpace(request.StatusCode)
            ? entity.Status.StatusCode
            : request.StatusCode.Trim().ToUpperInvariant();

        var newStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == statusCode, ct);
        if (newStatus is null)
            return ApiResponse<AssetDetailDto>.Fail("Trạng thái tài sản không hợp lệ.", "INVALID_STATUS");

        var oldStatusId = entity.StatusId;
        var oldStatusCode = entity.Status.StatusCode;
        var now = DateTime.UtcNow;
        var (actorUserId, actorName) = await ResolveCurrentActorAsync(ct);

        var identityChanged = !string.Equals(entity.AssetCode, code, StringComparison.OrdinalIgnoreCase)
            || !string.Equals(entity.SerialNumber, serial, StringComparison.OrdinalIgnoreCase);

        entity.AssetCode = code;
        entity.Name = request.Name.Trim();
        entity.CategoryId = request.CategoryId;
        entity.LocationId = request.LocationId;
        entity.StatusId = newStatus.StatusId;
        entity.Brand = NullIfWhiteSpace(request.Brand);
        entity.Model = NullIfWhiteSpace(request.Model);
        entity.SerialNumber = serial;
        entity.PurchaseDate = request.PurchaseDate;
        entity.PurchasePrice = request.PurchasePrice;
        entity.WarrantyUntil = request.WarrantyUntil;
        entity.ImageUrl = SanitizeImageUrl(request.ImageUrl);
        entity.Description = NullIfWhiteSpace(request.Description);
        entity.UpdatedAt = now;

        if (newStatus.StatusCode == "DISPOSED")
        {
            entity.AssignedUserId = null;
            entity.DepartmentId = null;
            entity.AssignedDate = null;
            entity.HandoverStatus = null;
        }

        var activeQr = entity.QrCodes.FirstOrDefault(qr => qr.IsActive);
        if (activeQr is null || identityChanged)
        {
            var newQrValue = await BuildUniqueQrValueAsync(code, serial, excludeAssetId: entity.AssetId, ct);
            if (activeQr is not null)
            {
                activeQr.QRValue = newQrValue;
            }
            else
            {
                entity.QrCodes.Add(new QrCode
                {
                    QRValue = newQrValue,
                    IsActive = true,
                    IssuedAt = now,
                });
            }
        }

        var isDisposeTransition = newStatus.StatusCode == "DISPOSED" && oldStatusCode != "DISPOSED";
        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = entity.AssetId,
            EventType = isDisposeTransition ? "DISPOSE" : "UPDATE",
            OldStatusId = oldStatusId,
            NewStatusId = newStatus.StatusId,
            ChangedBy = actorUserId,
            ActorName = actorName,
            ChangedAt = now,
            Note = isDisposeTransition
                ? "Chuyển trạng thái sang Đã thanh lý / Ngừng sử dụng"
                : "Cập nhật thông tin hồ sơ tài sản",
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            isDisposeTransition ? "DISPOSE_ASSET" : "UPDATE_ASSET",
            "Quản lý tài sản",
            $"{entity.AssetCode} — {entity.Name}",
            "Assets",
            entity.AssetId.ToString(),
            actorUserId: actorUserId,
            actorName: actorName,
            ct: ct);

        var detail = await LoadDetailDtoAsync(entity.AssetId, ct);
        return ApiResponse<AssetDetailDto>.Ok(detail!, "Cập nhật tài sản thành công");
    }

    public async Task<ApiResponse<AssetDetailDto>> DisposeAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Assets
            .Include(a => a.Status)
            .FirstOrDefaultAsync(a => a.AssetId == id && !a.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<AssetDetailDto>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        if (entity.Status.StatusCode == "DISPOSED")
            return ApiResponse<AssetDetailDto>.Fail("Tài sản này đã ở trạng thái Ngừng sử dụng / Thanh lý.", "ALREADY_DISPOSED");

        var disposedStatus = await _db.AssetStatuses.FirstOrDefaultAsync(s => s.StatusCode == "DISPOSED", ct);
        if (disposedStatus is null)
            return ApiResponse<AssetDetailDto>.Fail("Không tìm thấy cấu hình trạng thái DISPOSED.", "STATUS_MISSING");

        var oldStatusId = entity.StatusId;
        var now = DateTime.UtcNow;
        var (actorUserId, actorName) = await ResolveCurrentActorAsync(ct);

        entity.StatusId = disposedStatus.StatusId;
        entity.AssignedUserId = null;
        entity.DepartmentId = null;
        entity.AssignedDate = null;
        entity.HandoverStatus = null;
        entity.UpdatedAt = now;

        _db.AssetStatusHistories.Add(new AssetStatusHistory
        {
            AssetId = entity.AssetId,
            EventType = "DISPOSE",
            OldStatusId = oldStatusId,
            NewStatusId = disposedStatus.StatusId,
            ChangedBy = actorUserId,
            ActorName = actorName,
            ChangedAt = now,
            Note = "Ngừng sử dụng / Thanh lý tài sản",
        });

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "DISPOSE_ASSET",
            "Quản lý tài sản",
            $"{entity.AssetCode} — {entity.Name}",
            "Assets",
            entity.AssetId.ToString(),
            actorUserId: actorUserId,
            actorName: actorName,
            ct: ct);

        var detail = await LoadDetailDtoAsync(entity.AssetId, ct);
        return ApiResponse<AssetDetailDto>.Ok(detail!, "Đã chuyển tài sản sang trạng thái Ngừng sử dụng / Thanh lý");
    }

    public async Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Assets
            .Include(a => a.Status)
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == id && !a.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<object>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        if (entity.Status.StatusCode == "IN_USE" || entity.AssignedUserId.HasValue)
        {
            return ApiResponse<object>.Fail(
                "Không thể xóa tài sản đang được sử dụng hoặc bàn giao. Vui lòng thu hồi trước.",
                "ASSET_IN_USE");
        }

        var originalCode = entity.AssetCode;
        var originalName = entity.Name;
        var now = DateTime.UtcNow;

        entity.IsDeleted = true;
        entity.UpdatedAt = now;
        entity.AssetCode = TruncateWithDeleteSuffix(entity.AssetCode, entity.AssetId, 30);
        if (!string.IsNullOrWhiteSpace(entity.SerialNumber))
            entity.SerialNumber = TruncateWithDeleteSuffix(entity.SerialNumber, entity.AssetId, 80);

        foreach (var qr in entity.QrCodes.Where(q => q.IsActive))
        {
            qr.IsActive = false;
            qr.RevokeAt = now;
            qr.RevokeReason = "Tài sản đã bị xóa";
        }

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "DELETE_ASSET",
            "Quản lý tài sản",
            $"{originalCode} — {originalName}",
            "Assets",
            entity.AssetId.ToString(),
            ct: ct);

        return ApiResponse<object>.Ok(new { entity.AssetId }, "Đã xóa tài sản thành công");
    }

    public async Task<ApiResponse<AssetQrDto>> GetQrCodeAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Assets
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == id && !a.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<AssetQrDto>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        var activeQr = entity.QrCodes
            .Where(q => q.IsActive)
            .OrderByDescending(q => q.IssuedAt)
            .FirstOrDefault();

        if (activeQr is null)
        {
            var qrValue = await BuildUniqueQrValueAsync(entity.AssetCode, entity.SerialNumber, entity.AssetId, ct);
            activeQr = new QrCode
            {
                AssetId = entity.AssetId,
                QRValue = qrValue,
                IsActive = true,
                IssuedAt = DateTime.UtcNow,
            };
            _db.QRCodes.Add(activeQr);
            await _db.SaveChangesAsync(ct);
        }

        return ApiResponse<AssetQrDto>.Ok(new AssetQrDto
        {
            AssetId = entity.AssetId,
            AssetCode = entity.AssetCode,
            AssetName = entity.Name,
            SerialNumber = entity.SerialNumber,
            QrValue = activeQr.QRValue,
            IsActive = activeQr.IsActive,
            IssuedAt = activeQr.IssuedAt,
        });
    }

    public async Task<ApiResponse<AssetQrDto>> RegenerateQrCodeAsync(
        int id,
        RegenerateQrRequest request,
        CancellationToken ct = default)
    {
        var reason = request.Reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(reason))
            return ApiResponse<AssetQrDto>.Fail("Vui lòng nhập lý do thu hồi và cấp lại mã QR.", "VALIDATION_ERROR");

        var entity = await _db.Assets
            .Include(a => a.Status)
            .Include(a => a.QrCodes)
            .FirstOrDefaultAsync(a => a.AssetId == id && !a.IsDeleted, ct);

        if (entity is null)
            return ApiResponse<AssetQrDto>.Fail("Không tìm thấy tài sản.", "NOT_FOUND");

        if (string.Equals(entity.Status.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<AssetQrDto>.Fail("Không thể cấp lại mã QR cho thiết bị đã thanh lý.", "ASSET_DISPOSED");

        var now = DateTime.UtcNow;
        foreach (var oldQr in entity.QrCodes.Where(q => q.IsActive))
        {
            oldQr.IsActive = false;
            oldQr.RevokeAt = now;
            oldQr.RevokeReason = reason.Length <= 500 ? reason : reason[..500];
        }

        var version = entity.QrCodes.Count + 1;
        var serialPart = string.IsNullOrWhiteSpace(entity.SerialNumber) ? entity.AssetCode : entity.SerialNumber;
        var versionedBase = $"SECUAM|{entity.AssetCode}|{serialPart}|V{version}";
        var candidate = versionedBase.Length <= 200 ? versionedBase : versionedBase[..200];

        while (await _db.QRCodes.AnyAsync(q => q.QRValue == candidate, ct))
        {
            var suffix = $"-{Guid.NewGuid().ToString("N")[..6]}";
            var maxPrefix = 200 - suffix.Length;
            candidate = $"{(candidate.Length <= maxPrefix ? candidate : candidate[..maxPrefix])}{suffix}";
        }

        var newQr = new QrCode
        {
            AssetId = entity.AssetId,
            QRValue = candidate,
            IsActive = true,
            IssuedAt = now,
        };
        _db.QRCodes.Add(newQr);
        entity.UpdatedAt = now;
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "REGENERATE_QR",
            "Quản lý tài sản",
            $"{entity.AssetCode} — Cấp lại mã QR mới (Lý do: {reason})",
            "QRCodes",
            newQr.QRCodeId.ToString(),
            ct: ct);

        return ApiResponse<AssetQrDto>.Ok(
            new AssetQrDto
            {
                AssetId = entity.AssetId,
                AssetCode = entity.AssetCode,
                AssetName = entity.Name,
                SerialNumber = entity.SerialNumber,
                QrValue = newQr.QRValue,
                IsActive = newQr.IsActive,
                IssuedAt = newQr.IssuedAt,
            },
            $"Đã thu hồi tem cũ và cấp lại mã QR mới cho {entity.AssetCode}");
    }

    public async Task<ApiResponse<QrScanResultDto>> ScanQrCodeAsync(string code, CancellationToken ct = default)
    {
        var trimmed = code?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmed))
            return ApiResponse<QrScanResultDto>.Fail("Vui lòng quét hoặc nhập mã QR / mã tài sản.", "VALIDATION_ERROR");

        var qr = await _db.QRCodes
            .AsNoTracking()
            .Include(q => q.Asset)
            .FirstOrDefaultAsync(q => q.QRValue == trimmed, ct);

        int? targetAssetId = qr is not null && !qr.Asset.IsDeleted ? qr.AssetId : null;

        if (!targetAssetId.HasValue)
        {
            var upperCode = trimmed.ToUpperInvariant();
            string? extractedCode = null;
            if (trimmed.StartsWith("SECUAM|", StringComparison.OrdinalIgnoreCase))
            {
                var parts = trimmed.Split('|');
                if (parts.Length >= 2 && !string.IsNullOrWhiteSpace(parts[1]))
                    extractedCode = parts[1].Trim().ToUpperInvariant();
            }

            var matchedAsset = await _db.Assets
                .AsNoTracking()
                .Where(a => !a.IsDeleted && (a.AssetCode == upperCode || (extractedCode != null && a.AssetCode == extractedCode)))
                .Select(a => new { a.AssetId })
                .FirstOrDefaultAsync(ct);

            if (matchedAsset is not null)
            {
                targetAssetId = matchedAsset.AssetId;
                qr = await _db.QRCodes
                    .AsNoTracking()
                    .Where(q => q.AssetId == targetAssetId.Value && q.IsActive)
                    .OrderByDescending(q => q.IssuedAt)
                    .FirstOrDefaultAsync(ct);
            }
        }

        if (!targetAssetId.HasValue)
            return ApiResponse<QrScanResultDto>.Fail("Không tìm thấy thiết bị tương ứng với mã QR hoặc mã tài sản này.", "NOT_FOUND");

        var detail = await LoadDetailDtoAsync(targetAssetId.Value, ct);
        if (detail is null)
            return ApiResponse<QrScanResultDto>.Fail("Không tìm thấy thông tin thiết bị.", "NOT_FOUND");

        var http = _httpContextAccessor.HttpContext;
        var role = http?.User.FindFirstValue(ClaimTypes.Role);
        var isEmployee = string.Equals(role, "EMPLOYEE", StringComparison.OrdinalIgnoreCase);
        var currentUserId = int.TryParse(http?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid) ? uid : (int?)null;
        var canOpenDetail = !isEmployee || (currentUserId.HasValue && detail.AssignedUserId == currentUserId.Value);

        AssetDto assetInfo = detail;
        if (!canOpenDetail)
        {
            assetInfo = new AssetDto
            {
                AssetId = detail.AssetId,
                AssetCode = detail.AssetCode,
                Name = detail.Name,
                CategoryId = detail.CategoryId,
                CategoryCode = detail.CategoryCode,
                CategoryName = detail.CategoryName,
                LocationId = detail.LocationId,
                LocationName = detail.LocationName,
                DepartmentId = detail.DepartmentId,
                DepartmentName = detail.DepartmentName,
                StatusCode = detail.StatusCode,
                StatusName = detail.StatusName,
                Brand = detail.Brand,
                Model = detail.Model,
                SerialNumber = detail.SerialNumber,
                ImageUrl = detail.ImageUrl,
                QrValue = detail.QrValue,
            };
        }

        if (qr is not null && !qr.IsActive)
        {
            var reasonText = string.IsNullOrWhiteSpace(qr.RevokeReason) ? string.Empty : $" (Lý do: {qr.RevokeReason})";
            return ApiResponse<QrScanResultDto>.Ok(
                new QrScanResultDto
                {
                    Status = "REVOKED",
                    Message = $"Mã QR này đã bị thu hồi{reasonText}. Vui lòng sử dụng tem QR mới nhất.",
                    QrCodeId = qr.QRCodeId,
                    QrValue = qr.QRValue,
                    IsActive = false,
                    IssuedAt = qr.IssuedAt,
                    RevokeAt = qr.RevokeAt,
                    RevokeReason = qr.RevokeReason,
                    CanOpenDetail = canOpenDetail,
                    Asset = assetInfo,
                },
                "Mã QR đã bị thu hồi");
        }

        if (string.Equals(detail.StatusCode, "DISPOSED", StringComparison.OrdinalIgnoreCase))
        {
            return ApiResponse<QrScanResultDto>.Ok(
                new QrScanResultDto
                {
                    Status = "DISPOSED",
                    Message = "Thiết bị này đã ngừng sử dụng / thanh lý.",
                    QrCodeId = qr?.QRCodeId,
                    QrValue = qr?.QRValue ?? detail.QrValue ?? trimmed,
                    IsActive = qr?.IsActive ?? true,
                    IssuedAt = qr?.IssuedAt,
                    CanOpenDetail = canOpenDetail,
                    Asset = assetInfo,
                },
                "Thiết bị đã thanh lý");
        }

        return ApiResponse<QrScanResultDto>.Ok(
            new QrScanResultDto
            {
                Status = "VALID",
                Message = canOpenDetail
                    ? "Đã nhận diện thiết bị hợp lệ."
                    : "Thiết bị hợp lệ nhưng hiện không được bàn giao cho tài khoản của bạn.",
                QrCodeId = qr?.QRCodeId,
                QrValue = qr?.QRValue ?? detail.QrValue ?? trimmed,
                IsActive = qr?.IsActive ?? true,
                IssuedAt = qr?.IssuedAt,
                CanOpenDetail = canOpenDetail,
                Asset = assetInfo,
            },
            "Quét mã QR thành công");
    }

    private async Task<AssetDetailDto?> LoadDetailDtoAsync(int assetId, CancellationToken ct)
    {
        return await _db.Assets
            .AsNoTracking()
            .Where(a => a.AssetId == assetId && !a.IsDeleted)
            .Select(a => new AssetDetailDto
            {
                AssetId = a.AssetId,
                AssetCode = a.AssetCode,
                Name = a.Name,
                CategoryId = a.CategoryId,
                CategoryCode = a.Category.CategoryCode,
                CategoryName = a.Category.CategoryName,
                LocationId = a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : null,
                DepartmentId = a.DepartmentId,
                DepartmentName = a.Department != null ? a.Department.DepartmentName : null,
                AssignedUserId = a.AssignedUserId,
                AssignedUserName = a.AssignedUser != null ? a.AssignedUser.FullName : null,
                StatusCode = a.Status.StatusCode,
                StatusName = a.Status.StatusName,
                HandoverStatus = a.HandoverStatus,
                Brand = a.Brand,
                Model = a.Model,
                SerialNumber = a.SerialNumber,
                PurchaseDate = a.PurchaseDate,
                PurchasePrice = a.PurchasePrice,
                WarrantyUntil = a.WarrantyUntil,
                AssignedDate = a.AssignedDate,
                ImageUrl = a.ImageUrl,
                QrValue = a.QrCodes
                    .Where(qr => qr.IsActive)
                    .OrderByDescending(qr => qr.IssuedAt)
                    .Select(qr => qr.QRValue)
                    .FirstOrDefault(),
                Description = a.Description,
                CreatedAt = a.CreatedAt,
                UpdatedAt = a.UpdatedAt,
                Histories = a.StatusHistories
                    .OrderByDescending(h => h.ChangedAt)
                    .ThenByDescending(h => h.HistoryId)
                    .Select(h => new AssetHistoryDto
                    {
                        HistoryId = h.HistoryId,
                        EventType = h.EventType,
                        OldStatusCode = h.OldStatus != null ? h.OldStatus.StatusCode : null,
                        NewStatusCode = h.NewStatus != null ? h.NewStatus.StatusCode : null,
                        ActorName = h.ActorName ?? (h.ChangedByUser != null ? h.ChangedByUser.FullName : "Hệ thống"),
                        ChangedAt = h.ChangedAt,
                        Note = h.Note,
                    })
                    .ToList(),
            })
            .FirstOrDefaultAsync(ct);
    }

    private async Task<(int? UserId, string ActorName)> ResolveCurrentActorAsync(CancellationToken ct)
    {
        var http = _httpContextAccessor.HttpContext;
        if (http is null) return (null, "Hệ thống");

        int? userId = int.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var uid)
            ? uid
            : null;

        if (userId.HasValue)
        {
            var fullName = await _db.Users
                .AsNoTracking()
                .Where(u => u.UserId == userId.Value)
                .Select(u => u.FullName)
                .FirstOrDefaultAsync(ct);

            if (!string.IsNullOrWhiteSpace(fullName))
                return (userId, fullName);
        }

        var claimName = http.User.FindFirstValue(ClaimTypes.Name)
            ?? http.User.FindFirstValue(ClaimTypes.Email)
            ?? "Hệ thống";

        return (userId, claimName);
    }

    private async Task<string> BuildUniqueQrValueAsync(string assetCode, string? serialNumber, int? excludeAssetId, CancellationToken ct)
    {
        var raw = $"SECUAM|{assetCode}|{(string.IsNullOrWhiteSpace(serialNumber) ? assetCode : serialNumber)}";
        var candidate = raw.Length <= 200 ? raw : raw[..200];

        var duplicate = await _db.QRCodes.AnyAsync(
            q => q.QRValue == candidate && (!excludeAssetId.HasValue || q.AssetId != excludeAssetId.Value),
            ct);

        if (!duplicate) return candidate;

        var suffix = $"-{Guid.NewGuid().ToString("N")[..6]}";
        var maxPrefix = 200 - suffix.Length;
        return $"{(candidate.Length <= maxPrefix ? candidate : candidate[..maxPrefix])}{suffix}";
    }

    private static string? NullIfWhiteSpace(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? SanitizeImageUrl(string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl)) return null;
        var trimmed = imageUrl.Trim();
        if (trimmed.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return null;
        return trimmed.Length <= 500 ? trimmed : null;
    }

    private static string TruncateWithDeleteSuffix(string value, int id, int maxLen)
    {
        var suffix = $"_DEL_{id}";
        var maxPrefix = maxLen - suffix.Length;
        if (maxPrefix <= 0) return suffix[..maxLen];
        var prefix = value.Length <= maxPrefix ? value : value[..maxPrefix];
        return $"{prefix}{suffix}";
    }
}
