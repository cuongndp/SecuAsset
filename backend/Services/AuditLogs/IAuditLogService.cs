using backend.Dtos.AuditLogs;
using backend.Dtos.Common;

namespace backend.Services.AuditLogs;

public interface IAuditLogService
{
    Task<ApiResponse<List<AuditLogDto>>> GetAllAsync(AuditLogQueryParams query, CancellationToken ct = default);

    Task LogAsync(
        string action,
        string module,
        string targetSummary,
        string? entityName = null,
        string? entityId = null,
        string status = "SUCCESS",
        int? actorUserId = null,
        string? actorEmail = null,
        string? actorName = null,
        string? roleCode = null,
        string? ipAddress = null,
        string? oldValue = null,
        string? newValue = null,
        CancellationToken ct = default);
}
