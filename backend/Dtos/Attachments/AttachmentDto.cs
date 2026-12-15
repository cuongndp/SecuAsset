namespace backend.Dtos.Attachments;

public class AttachmentDto
{
    public int AttachmentId { get; set; }
    public int? AssetId { get; set; }
    public int? RepairRequestId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string FileUrl { get; set; } = string.Empty;
    public string? ContentType { get; set; }
    public long FileSize { get; set; }
    public DateTime UploadedAt { get; set; }
}
