using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Server.Features.Images.DTO;
using Server.Features.Images.Service;
using Server.Shared.Authorization;
using Server.Shared.Filter;
using Server.Shared.Http;

namespace Server.Features.Images
{
    [ApiController]
    [Route("API/[controller]")]
    [EnableCors("AllowOrigin")]
    public class UploadsController(IImageUploadService imageUploadService) : Controller
    {
        [HttpPost]
        [Authorize]
        [EnableRateLimiting(ImageUploadRules.RateLimitPolicy)]
        [ValidationFilter<CreateUploadsRequestDTO>]
        public async Task<ActionResult<ApiResponse<CreateUploadsResponseDTO>>> CreateUploads([FromBody] CreateUploadsRequestDTO request)
        {
            var items = await imageUploadService.CreateUploads(User.GetRequiredUserId(), request.Items);
            return Ok(ApiResponse<CreateUploadsResponseDTO>.Ok(new CreateUploadsResponseDTO { Items = items }));
        }
    }
}
