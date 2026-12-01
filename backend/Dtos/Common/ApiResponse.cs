namespace backend.Dtos.Common;

public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public string? Code { get; set; }
    public Dictionary<string, string[]>? Errors { get; set; }

    public static ApiResponse<T> Ok(T? data, string message = "Thao tác thành công") => new()
    {
        Success = true,
        Message = message,
        Data = data
    };

    public static ApiResponse<T> Fail(
        string message,
        string? code = null,
        Dictionary<string, string[]>? errors = null) => new()
        {
            Success = false,
            Message = message,
            Code = code,
            Errors = errors
        };
}