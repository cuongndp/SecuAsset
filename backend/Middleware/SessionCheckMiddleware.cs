using System.Security.Claims;
using StackExchange.Redis;
namespace backend.Middleware
{
	public class SessionCheckMiddleware
	{
		private readonly RequestDelegate _next;
		private readonly IConnectionMultiplexer _redis;

		public SessionCheckMiddleware(RequestDelegate next, IConnectionMultiplexer redis)
		{
			_next = next;
			_redis = redis;
		}

		public async Task InvokeAsync(HttpContext ctx)
		{
			if (ctx.User.Identity?.IsAuthenticated == true)
			{
				var sid = ctx.User.FindFirstValue("sid");

				if (string.IsNullOrEmpty(sid))
				{
					await Fail(ctx);
					return;
				}

				bool alive;
				try
				{
					alive = await _redis.GetDatabase().KeyExistsAsync($"auth:session:{sid}");
				}
				catch (RedisConnectionException)
				{
					alive = true;      // Redis lỗi ≠ phiên bị thu hồi
				}

				if (!alive)
				{
					await Fail(ctx);
					return;
				}
			}

			await _next(ctx);
		}

		private static Task Fail(HttpContext ctx)
		{
			ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
			return ctx.Response.WriteAsJsonAsync(new
			{
				success = false,
				message = "Phiên đăng nhập đã hết hiệu lực, vui lòng đăng nhập lại"
			});
		}
	}
}
