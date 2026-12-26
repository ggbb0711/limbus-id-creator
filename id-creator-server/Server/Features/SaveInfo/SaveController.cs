using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
using AutoMapper;
using Server.Features.Post;
using Server.Features.Post.DTO;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Enum;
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
    [Route("API/Save")]
    [EnableCors("AllowOrigin")]
    [Authorize]
    public class SaveController(
        ISaveService saveService,
        IPostService postService,
        IPostCardBuilder postCardBuilder,
        IAuthorizationService authorizationService,
        ISaveDtoMapper<SavedIDRequestDTO> identityMapper,
        ISaveDtoMapper<SavedEgoRequestDTO> egoMapper,
        IMapper mapper) : Controller
    {
        private const int MaxPageSize = 100;

        [HttpGet("{type}/{saveId:guid}")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<object>>>> GetSavedInfo(SaveType type, Guid saveId, [FromQuery] bool includeSkill = false)
        {
            var save = await saveService.FindById(saveId, type, includeSkill)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            return Ok(ApiResponse<SaveInfoResponseDTO<object>>.Ok(ToResponse(save)));
        }

        [HttpGet("{type}")]
        public async Task<ActionResult<ApiResponse<SaveListResponseDTO<object>>>> GetSavedInfos(SaveType type,
            [FromQuery] Guid userId,
            [FromQuery] string searchName = "",
            [FromQuery] int page = 0,
            [FromQuery] int limit = 10)
        {
            await EnsureOwner(userId);

            var option = new SearchSaveParams()
            {
                Name = searchName,
                Type = type,
                UserId = userId,
                Limit = Math.Clamp(limit, 1, MaxPageSize),
                Page = Math.Max(page, 0)
            };
            var response = (await saveService.Find(option)).Select(SummaryOf).ToList();
            var postsBySave = await postService.FindPostsBySave([.. response.Select(s => s.Id)]);
            foreach (var save in response)
                save.LinkedPosts = mapper.Map<List<LinkedPostDTO>>(postsBySave.GetValueOrDefault(save.Id) ?? []);

            return Ok(ApiResponse<SaveListResponseDTO<object>>.Ok(new SaveListResponseDTO<object>
            {
                List = response,
                Total = await saveService.Count(option),
            }));
        }

        [HttpDelete("{type}/{saveId:guid}")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<object>>>> DeleteSave(SaveType type, Guid saveId)
        {
            var save = await saveService.FindById(saveId, type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            var deleted = await saveService.Delete(saveId, type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await postService.UnlinkSave(saveId);

            return Ok(ApiResponse<SaveInfoResponseDTO<object>>.Ok(SummaryOf(deleted), "Deletion successful"));
        }

        [HttpPatch("{type}/{saveId:guid}/name")]
        [ValidationFilter<RenameSaveRequestDTO>]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<object>>>> RenameSave(SaveType type, Guid saveId, [FromBody] RenameSaveRequestDTO request)
        {
            var save = await saveService.FindById(saveId, type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);

            var renamed = await saveService.Rename(saveId, type, request.Name)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            return Ok(ApiResponse<SaveInfoResponseDTO<object>>.Ok(SummaryOf(renamed), "Save has been renamed"));
        }

        [HttpPost("{type}/{saveId:guid}/Share")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<object>>>> ShareSave(SaveType type, Guid saveId, [FromQuery] bool newCode = false)
        {
            await EnsureOwnedSave(type, saveId);
            var shared = await saveService.Share(saveId, type, newCode)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            return Ok(ApiResponse<SaveInfoResponseDTO<object>>.Ok(SummaryOf(shared)));
        }

        [HttpDelete("{type}/{saveId:guid}/Share")]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<object>>>> UnshareSave(SaveType type, Guid saveId)
        {
            await EnsureOwnedSave(type, saveId);
            var unshared = await saveService.Unshare(saveId, type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            return Ok(ApiResponse<SaveInfoResponseDTO<object>>.Ok(SummaryOf(unshared)));
        }

        [HttpGet("Shared/{code}")]
        [AllowAnonymous]
        public async Task<ActionResult<ApiResponse<SharedSaveResponseDTO>>> GetShared(string code)
        {
            var save = await saveService.FindShared(code);
            if (save?.ShareCode == null) throw new NotFoundException(ApiErrors.ShareNotFound);
            if (save.IsShareRemoved) throw new GoneException(ApiErrors.ShareRemoved);
            if (save.User == null || save.User.IsBanned()) throw new GoneException(ApiErrors.ShareAuthorBanned);

            return Ok(ApiResponse<SharedSaveResponseDTO>.Ok(new SharedSaveResponseDTO
            {
                Code = save.ShareCode,
                Slug = PostRules.Slug(save.Name),
                Type = save.Type,
                Name = save.Name,
                SaveTime = save.SaveTime,
                SaveInfo = postCardBuilder.ShownCard(save),
                UserId = save.UserId,
                UserName = save.User.UserName,
                UserIcon = save.User.UserIcon?.Url ?? "",
            }));
        }

        [HttpPost("Identity")]
        [ValidationFilter<SavedIDRequestDTO>]
        public Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedIDRequestDTO>>>> CreateIdentitySave([FromBody] SavedInfoRequestDTO<SavedIDRequestDTO> saveData) =>
            CreateSave(saveData, identityMapper);

        [HttpPost("Ego")]
        [ValidationFilter<SavedEgoRequestDTO>]
        public Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> CreateEgoSave([FromBody] SavedInfoRequestDTO<SavedEgoRequestDTO> saveData) =>
            CreateSave(saveData, egoMapper);

        [HttpPut("Identity")]
        [ValidationFilter<SavedIDRequestDTO>]
        public Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedIDRequestDTO>>>> UpdateIdentitySave([FromBody] SavedInfoRequestDTO<SavedIDRequestDTO> saveData) =>
            UpdateSave(saveData, identityMapper);

        [HttpPut("Ego")]
        [ValidationFilter<SavedEgoRequestDTO>]
        public Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> UpdateEgoSave([FromBody] SavedInfoRequestDTO<SavedEgoRequestDTO> saveData) =>
            UpdateSave(saveData, egoMapper);

        private async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> CreateSave<TDto>(SavedInfoRequestDTO<TDto> saveData, ISaveDtoMapper<TDto> saveMapper)
            where TDto : class, ICardRequestDTO
        {
            var save = ToSave(saveData, saveMapper);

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

        private async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<TDto>>>> UpdateSave<TDto>(SavedInfoRequestDTO<TDto> saveData, ISaveDtoMapper<TDto> saveMapper)
            where TDto : class, ICardRequestDTO
        {
            var save = ToSave(saveData, saveMapper);

            var existing = await saveService.FindById(save.Id, saveMapper.Type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(existing.UserId);

            var updated = await saveService.Update(save, saveData.SaveInfo.ImageIds, saveData.ExpectedSaveTime)
                ?? throw new NotFoundException(ApiErrors.SaveUpdateFailed);
            return Ok(ApiResponse<SaveInfoResponseDTO<TDto>>.Ok(saveMapper.ToResponse(updated), "Save has been updated"));
        }

        private Save ToSave<TDto>(SavedInfoRequestDTO<TDto> saveData, ISaveDtoMapper<TDto> saveMapper)
        {
            var save = saveMapper.ToSave(saveData);
            save.UserId = User.GetRequiredUserId();
            return save;
        }

        private SaveInfoResponseDTO<object> ToResponse(Save save) =>
            save.Type == SaveType.Identity ? Erase(identityMapper.ToResponse(save)) : Erase(egoMapper.ToResponse(save));

        private SaveInfoResponseDTO<object> SummaryOf(Save save)
        {
            var response = ToResponse(save);
            response.SaveInfo = null;
            return response;
        }

        private static SaveInfoResponseDTO<object> Erase<TDto>(SaveInfoResponseDTO<TDto> response) where TDto : class => new()
        {
            Id = response.Id,
            Name = response.Name,
            SaveTime = response.SaveTime,
            PreviewImg = response.PreviewImg,
            SaveInfo = response.SaveInfo,
            LinkedPosts = response.LinkedPosts,
            ShareCode = response.ShareCode,
            ShareSlug = response.ShareSlug,
        };

        private async Task EnsureOwnedSave(SaveType type, Guid saveId)
        {
            var save = await saveService.FindById(saveId, type)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await EnsureOwner(save.UserId);
        }

        private async Task EnsureOwner(Guid ownerId)
        {
            var authResult = await authorizationService.AuthorizeAsync(User, new OwnedResource(ownerId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);
        }
    }
}
