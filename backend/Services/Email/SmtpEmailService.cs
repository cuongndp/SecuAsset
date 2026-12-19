using System.Net;
using System.Net.Mail;

namespace backend.Services.Email;

public class SmtpEmailService : IEmailService
{
    private readonly IConfiguration _config;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(IConfiguration config, ILogger<SmtpEmailService> logger)
    {
        _config = config;
        _logger = logger;
    }

    public async Task SendAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default)
    {
        var section = _config.GetSection("Smtp");
        var host = section["Host"]?.Trim();
        if (string.IsNullOrWhiteSpace(host))
            throw new InvalidOperationException("Chưa cấu hình máy chủ gửi email (Smtp:Host).");

        var port = section.GetValue("Port", 587);
        var username = section["Username"]?.Trim();
        var password = section["Password"];
        var fromEmail = section["FromEmail"]?.Trim();
        if (string.IsNullOrWhiteSpace(fromEmail))
            fromEmail = !string.IsNullOrWhiteSpace(username) && username.Contains('@')
                ? username
                : "noreply@secuam.local";

        var fromName = section["FromName"]?.Trim();
        if (string.IsNullOrWhiteSpace(fromName))
            fromName = "SecuAM Security";

        var enableSslRaw = section["EnableSsl"];
        var enableSsl = bool.TryParse(enableSslRaw, out var parsedSsl)
            ? parsedSsl
            : (port == 587 || port == 465);

        using var message = new MailMessage
        {
            From = new MailAddress(fromEmail, fromName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true,
        };
        message.To.Add(new MailAddress(toEmail));

        using var client = new SmtpClient(host, port)
        {
            EnableSsl = enableSsl,
            Timeout = 10_000,
        };

        if (!string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password))
        {
            client.UseDefaultCredentials = false;
            client.Credentials = new NetworkCredential(username, password);
        }

        try
        {
            await client.SendMailAsync(message, ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Gửi email qua SMTP ({Host}:{Port}) thất bại tới {ToEmail}", host, port, toEmail);
            throw;
        }
    }
}
