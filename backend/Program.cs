using backend.Authorization;
using backend.Middleware;
using backend.Services.Assets;
using backend.Services.Assignments;
using backend.Services.Attachments;
using backend.Services.AuditLogs;
using backend.Services.Categories;
using backend.Services.Dashboard;
using backend.Services.Departments;
using backend.Services.Email;
using backend.Services.Employee;
using backend.Services.Locations;
using backend.Services.Maintenance;
using backend.Services.Notifications;
using backend.Services.RepairRequests;
using backend.Services.Reports;
using backend.Services.Returns;
using backend.Services.Settings;
using backend.Services.Stocktakes;
using backend.Services.Transfers;
using backend.Services.Users;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using SecuAsset.Api.Data;
using SecuAsset.backend.Services.Auth;                 // ← cho IAuthService/AuthService
using SecuAsset.backend.Services.Token;
using StackExchange.Redis;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHttpContextAccessor();     // bỏ nếu TokenServices không dùng

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

var redisConnection = builder.Configuration["Redis:Connection"] ?? "localhost:6379";
builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(new ConfigurationOptions
    {
        EndPoints = { redisConnection },
        AbortOnConnectFail = false,
        ConnectTimeout = 5000
    }));

var jwt = builder.Configuration.GetSection("Jwt");
var jwtKey = jwt["Key"] ?? throw new InvalidOperationException("Thiếu Jwt:Key trong cấu hình");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt["Issuer"],
            ValidAudience = jwt["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.Zero                      // ← hết hạn là chặn ngay
        };

        o.Events = new JwtBearerEvents                    // 401 trả JSON
        {
            OnChallenge = async ctx =>
            {
                ctx.HandleResponse();
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                ctx.Response.ContentType = "application/json";
                await ctx.Response.WriteAsync(
                    """{"success":false,"message":"Chưa đăng nhập hoặc token đã hết hạn"}""");
            }
        };
    });

builder.Services.AddAuthorization(o =>
{
    o.FallbackPolicy = new AuthorizationPolicyBuilder()   // ← mọi endpoint phải đăng nhập
        .RequireAuthenticatedUser()
        .Build();
});

builder.Services.AddScoped<IPermissionCacheService, PermissionCacheService>();
builder.Services.AddScoped<IEmailService, SmtpEmailService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ITokenServices, TokenServices>();
builder.Services.AddScoped<IDepartmentService, DepartmentService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<ICategoryService, CategoryService>();
builder.Services.AddScoped<ILocationService, LocationService>();
builder.Services.AddScoped<ISettingService, SettingService>();
builder.Services.AddScoped<IAuditLogService, AuditLogService>();
builder.Services.AddScoped<IAdminDashboardService, AdminDashboardService>();
builder.Services.AddScoped<IManagerDashboardService, ManagerDashboardService>();
builder.Services.AddScoped<IAssetService, AssetService>();
builder.Services.AddScoped<IAssignmentService, AssignmentService>();
builder.Services.AddScoped<IReturnService, ReturnService>();
builder.Services.AddScoped<ITransferService, TransferService>();
builder.Services.AddScoped<IMaintenanceService, MaintenanceService>();
builder.Services.AddScoped<IRepairRequestService, RepairRequestService>();
builder.Services.AddScoped<IStocktakeService, StocktakeService>();
builder.Services.AddScoped<IReportService, ReportService>();
builder.Services.AddScoped<IEmployeeService, EmployeeService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IAttachmentService, AttachmentService>();

builder.Services.AddCors(o => o.AddPolicy("web", p => p
    .WithOrigins("http://localhost:8080")
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()));

var app = builder.Build();

var uploadsPath = Path.Combine(app.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploadsPath);

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
    await DbInitializer.SeedAsync(db);

    var permCache = scope.ServiceProvider.GetRequiredService<IPermissionCacheService>();
    await permCache.InvalidateAllRolesAsync();
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("web");               // ← khớp tên policy
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsPath),
    RequestPath = "/uploads",
});
app.UseAuthentication();
app.UseMiddleware<SessionCheckMiddleware>();
app.UseAuthorization();

app.MapControllers();

app.MapGet("/health", (AppDbContext db, IConnectionMultiplexer mux) =>
{
    var dbOk = db.Database.CanConnect();
    var redisOk = mux.IsConnected;
    return dbOk && redisOk
        ? Results.Ok(new { db = dbOk, redis = redisOk })
        : Results.Problem($"db={dbOk}, redis={redisOk}");
}).AllowAnonymous();              // ← để healthcheck không bị 401

app.Run();