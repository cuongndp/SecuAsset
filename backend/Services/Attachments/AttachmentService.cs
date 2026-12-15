using System.Security.Claims;
using backend.Dtos.Attachments;
using backend.Dtos.Common;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Attachments;

public class AttachmentService : IAttachmentService
{
    private const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"
    };

    private readonly AppDbContext _db;
    private readonly IWebHostEnvironment _env;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public AttachmentService(
        AppDbContext db,
        IWebHostEnvironment env,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _env = env;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<AttachmentDto>> UploadAsync(
        IFormFile? file,
        int? assetId,
        int? repairRequestId,
        CancellationToken ct = default)
    {
        if (file is null || file.Length <= 0)
            return ApiResponse<AttachmentDto>.Fail("Vui lòng chọn tệp để tải lên.", "EMPTY_FILE");

        if (file.Length > MaxFileSizeBytes)
            return ApiResponse<AttachmentDto>.Fail("Kích thước tệp vượt quá giới hạn tối đa 5 MB.", "FILE_TOO_LARGE");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            return ApiResponse<AttachmentDto>.Fail(
                "Định dạng tệp không được hỗ trợ. Chỉ chấp nhận JPG, PNG, WEBP, GIF hoặc PDF.",
                "INVALID_FILE_TYPE");

        if (assetId.HasValue)
        {
            var assetExists = await _db.Assets.AnyAsync(a => a.AssetId == assetId.Value && !a.IsDeleted, ct);
            if (!assetExists)
                return ApiResponse<AttachmentDto>.Fail("Không tìm thấy tài sản đính kèm.", "NOT_FOUND");
        }

        if (repairRequestId.HasValue)
        {
            var reqExists = await _db.RepairRequests.AnyAsync(r => r.RequestId == repairRequestId.Value, ct);
            if (!reqExists)
                return ApiResponse<AttachmentDto>.Fail("Không tìm thấy phiếu yêu cầu đính kèm.", "NOT_FOUND");
        }

        var subFolder = repairRequestId.HasValue ? "repairs" : "assets";
        var uploadsRoot = Path.Combine(_env.ContentRootPath, "uploads", subFolder);
        Directory.CreateDirectory(uploadsRoot);

        var safeExt = ext.ToLowerInvariant();
        var storedFileName = $"{Guid.NewGuid():N}{safeExt}";
        var physicalPath = Path.Combine(uploadsRoot, storedFileName);
        var publicUrl = $"/uploads/{subFolder}/{storedFileName}";

        await using (var stream = new FileStream(physicalPath, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            await file.CopyToAsync(stream, ct);
        }

        int? uploaderId = int.TryParse(
            _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier),
            out var uid)
            ? uid
            : null;

        var originalName = Path.GetFileName(file.FileName);
        if (originalName.Length > 255)
            originalName = originalName[^255..];

        var entity = new Attachment
        {
            AssetId = assetId,
            RepairRequestId = repairRequestId,
            UploadedBy = uploaderId,
            FileName = originalName,
            FilePath = publicUrl,
            ContentType = file.ContentType,
            FileSize = file.Length,
            UploadedAt = DateTime.UtcNow,
            IsDeleted = false,
        };

        _db.Attachments.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPLOAD_ATTACHMENT",
            "Quản lý tài sản",
            $"{entity.FileName} ({entity.FilePath})",
            "Attachments",
            entity.AttachmentId.ToString(),
            actorUserId: uploaderId,
            ct: ct);

        return ApiResponse<AttachmentDto>.Ok(new AttachmentDto
        {
            AttachmentId = entity.AttachmentId,
            AssetId = entity.AssetId,
            RepairRequestId = entity.RepairRequestId,
            FileName = entity.FileName,
            FileUrl = entity.FilePath,
            ContentType = entity.ContentType,
            FileSize = entity.FileSize,
            UploadedAt = entity.UploadedAt,
        }, "Tải tệp lên thành công");
    }

    public async Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Attachments.FirstOrDefaultAsync(x => x.AttachmentId == id && !x.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<object>.Fail("Không tìm thấy tệp đính kèm.", "NOT_FOUND");

        entity.IsDeleted = true;
        entity.DeletedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        TryDeletePhysicalFile(entity.FilePath);

        await _audit.LogAsync(
            "DELETE_ATTACHMENT",
            "Quản lý tài sản",
            $"{entity.FileName} ({entity.FilePath})",
            "Attachments",
            entity.AttachmentId.ToString(),
            ct: ct);

        return ApiResponse<object>.Ok(new { entity.AttachmentId }, "Đã xóa tệp đính kèm");
    }

    private void TryDeletePhysicalFile(string filePath)
    {
        try
        {
            if (!filePath.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase)) return;
            var relative = filePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            var fullPath = Path.Combine(_env.ContentRootPath, relative);
            if (File.Exists(fullPath))
                File.Delete(fullPath);
        }
        catch
        {
            // Giữ thao tác xóa mềm thành công ngay cả khi tệp vật lý không còn
        }
    }
}
