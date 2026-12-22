using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using AutoMapper;
using Server.Features.Post.DTO;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Repository;
using Server.Features.SaveInfo.Service;
using Server.Shared.Authorization;
using Server.Shared.Exception;
using Server.Shared.Filter;
using Server.Shared.Http;
using Server.Shared.Model;

namespace Server.Features.SaveInfo
{
    [ApiController]
    [Route("API/[controller]")]
    [EnableCors("AllowOrigin")]
    [Authorize]
    [ValidationFilter<RenameSaveRequestDTO>]
    public abstract class SaveControllerBase<TDto>(
        ISaveService saveService,
        IPostService postService,
        IAuthorizationService authorizationService,
        ISaveDtoMapper<TDto> saveMapper,
        IMapper mapper) : Controller where TDto : class, ICardRequestDTO
    {
        private const int MaxPageSize = 100;

        [HttpGet("{SaveId}")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> GetSavedInfo(Guid SaveId, [FromQuery] bool includeSkill = false)
        {
            var save = await saveService.FindById(SaveId, saveMapper.Type, includeSkill)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(saveMapper.ToResponse(save)));
        }

        [HttpGet]
        public async Task<ActionResult<ApiResponse<SaveListResponseDTO<TDto>>>> GetSavedInfos([FromQuery] Guid userId,
            [FromQuery] string searchName = "",
            [FromQuery] int page = 0,
            [FromQuery] int limit = 10)
        {
            await EnsureOwner(userId);

            var option = new SearchSaveParams()
            {
                Name = searchName,
                Type = saveMapper.Type,
                UserId = userId,
                Limit = Math.Clamp(limit, 1, MaxPageSize),
                Page = Math.Max(page, 0)
            };
            var response = (await saveService.Find(option)).Select(SummaryOf).ToList();
            var postsBySave = await postService.FindPostsBySave([.. response.Select(s => s.Id)]);
            foreach (var save in response)
                save.LinkedPosts = mapper.Map<List<LinkedPostDTO>>(postsBySave.GetValueOrDefault(save.Id) ?? []);

            return Ok(ApiResponse<SaveListResponseDTO<TDto>>.Ok(new SaveListResponseDTO<TDto>
            {
                List = response,
                Total = await saveService.Count(option),
            }));
        }

        [HttpDelete]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> DeleteSave([FromBody] Guid SaveId)
        {
            var save = await saveService.FindById(SaveId, saveMapper.Type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            var deleted = await saveService.Delete(SaveId, saveMapper.Type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await postService.UnlinkSave(SaveId);

            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(SummaryOf(deleted), "Deletion successful"));
        }

        [HttpPost]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> CreateSave([FromBody] SavedInfoRequestDTO<TDto> saveData)
        {
            var save = ToSave(saveData);

            var existing = await saveService.FindById(save.Id, saveMapper.Type);
            if (existing is not null)
            {
                await EnsureOwner(existing.UserId);
                var updated = await saveService.Update(save, saveData.SaveInfo.ImageIds, null)
                    ?? throw new NotFoundException(ApiErrors.SaveUpdateFailed);
                return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(saveMapper.ToResponse(updated), "Save has been updated"));
            }

            var created = await saveService.Create(save, saveData.SaveInfo.ImageIds);
            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(saveMapper.ToResponse(created), "New save file created successfully"));
        }

        [HttpPut]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> UpdateSave([FromBody] SavedInfoRequestDTO<TDto> saveData)
        {
            var save = ToSave(saveData);

            var existing = await saveService.FindById(save.Id, saveMapper.Type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(existing.UserId);

            var updated = await saveService.Update(save, saveData.SaveInfo.ImageIds, saveData.ExpectedSaveTime)
                ?? throw new NotFoundException(ApiErrors.SaveUpdateFailed);
            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(saveMapper.ToResponse(updated), "Save has been updated"));
        }

        [HttpPatch("{SaveId}/name")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> RenameSave(Guid SaveId, [FromBody] RenameSaveRequestDTO request)
        {
            var save = await saveService.FindById(SaveId, saveMapper.Type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            var renamed = await saveService.Rename(SaveId, saveMapper.Type, request.Name)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(SummaryOf(renamed), "Save has been renamed"));
        }

        private Save ToSave(SavedInfoRequestDTO<TDto> saveData)
        {
            var save = saveMapper.ToSave(saveData);
            save.UserId = User.GetRequiredUserId();
            return save;
        }

        private SaveInfoResponseDTO<TDto> SummaryOf(Save save)
        {
            var response = saveMapper.ToResponse(save);
            response.SaveInfo = null;
            return response;
        }

        private async Task EnsureOwner(Guid ownerId)
        {
            var authResult = await authorizationService.AuthorizeAsync(User, new OwnedResource(ownerId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);
        }
    }
}
