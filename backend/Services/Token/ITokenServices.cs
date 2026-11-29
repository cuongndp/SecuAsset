using System.Security.Claims;

namespace SecuAsset.backend.Services.Token
{

    public interface ITokenServices
    {
        RefreshTokenResult GenerateRefreshToken(); //tạo refresh token
        AccessTokenResult GenerateAccessToken(IEnumerable<Claim> claims);
        public ClaimsPrincipal GetPrincipalFromExpiredToken(string token); //giải mã token
                                                                           //Task<ServiceResult<string>> RefreshToken(RefreshTokenRequest token);

    }
}