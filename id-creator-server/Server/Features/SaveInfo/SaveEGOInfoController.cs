using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;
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
    public class SaveEGOInfoController(ISavedInfoService<SavedEGOInfo, SavedEgo> savedInfoService, IPostService postService, IAuthorizationService authorizationService, IMapper map): Controller
    {
        private readonly ISavedInfoService<SavedEGOInfo, SavedEgo> _savedInfoService = savedInfoService;
        private readonly IAuthorizationService _authorizationService = authorizationService;
        private readonly IMapper _mapper = map;
        private const int MaxPageSize = 100;

        [HttpGet("{SaveId}")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> GetSavedInfo(Guid SaveId,
            [FromQuery] bool includeSkill=false)
        {
            var searchResult = await _savedInfoService.FindSavedInfoById(SaveId, includeSkill)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);

            var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(searchResult.UserId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

            return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(searchResult)));
        }

        [HttpGet]
        [EnableCors("AllowOrigin")]
        [Authorize]
        public async Task<ActionResult<ApiResponse<SaveListResponseDTO<SavedEgoRequestDTO>>>> GetSavedInfos([FromQuery] Guid userId,
            [FromQuery] string searchName = "",
            [FromQuery] int page = 0,
            [FromQuery] int limit = 10)
        {
            var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(userId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

            var option = new SearchSaveParams()
            {
                Name = searchName,
                UserId = userId,
                Limit = Math.Clamp(limit, 1, MaxPageSize),
                Page = Math.Max(page, 0)
            };
            var searchResult = await _savedInfoService.FindSavedInfos(option);
            var response = searchResult.Select(_mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>).ToList();
            var postsBySave = await postService.FindPostsBySave([.. response.Select(s => s.Id)]);
            foreach (var save in response)
                save.LinkedPosts = _mapper.Map<List<LinkedPostDTO>>(postsBySave.GetValueOrDefault(save.Id) ?? []);

            return Ok(ApiResponse<SaveListResponseDTO<SavedEgoRequestDTO>>.Ok(new SaveListResponseDTO<SavedEgoRequestDTO>
            {
                List = response,
                Total = await _savedInfoService.CountSavedInfos(option),
            }));
        }

        [HttpDelete]
        [EnableCors("AllowOrigin")]
        [Authorize]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> DeleteIDSave([FromBody] Guid SaveId)
        {
            var searchSave = await _savedInfoService.FindSavedInfoById(SaveId)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);

            var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(searchSave.UserId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

            var deletedSave = await _savedInfoService.DeleteSavedInfo(SaveId)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            await postService.UnlinkSave(SaveId);

            return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(deletedSave), "Deletion successful"));
        }

        [HttpPost]
        [EnableCors("AllowOrigin")]
        [Authorize]
        [ValidationFilter<SavedEgoRequestDTO>]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> CreateNewEGOSave(
            [FromBody] SavedInfoRequestDTO<SavedEgoRequestDTO> SaveData)
        {
            var userId = User.GetRequiredUserId();

            var saveEGOInfo = _mapper.Map<SavedEGOInfo>(SaveData);
            saveEGOInfo.UserId = userId;

            var existingSave = await _savedInfoService.FindSavedInfoById(saveEGOInfo.Id);
            if (existingSave is not null)
            {
                var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(existingSave.UserId), "SameUser");
                if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

                var updatedSavedInfo = await _savedInfoService.UpdateSavedInfo(saveEGOInfo, SaveData.SaveInfo.ImageIds, null)
                    ?? throw new NotFoundException(ApiErrors.SaveUpdateFailed);

                return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                    _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(updatedSavedInfo), "Save has been updated"));
            }

            var newSavedInfo = await _savedInfoService.CreateSavedInfo(saveEGOInfo, SaveData.SaveInfo.ImageIds);

            return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(newSavedInfo), "New save file created successfully"));
        }

        [HttpPut]
        [EnableCors("AllowOrigin")]
        [Authorize]
        [ValidationFilter<SavedEgoRequestDTO>]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> UpdateSave(
            [FromBody] SavedInfoRequestDTO<SavedEgoRequestDTO> SaveData)
        {
            var userId = User.GetRequiredUserId();

            var saveEGOInfo = _mapper.Map<SavedEGOInfo>(SaveData);
            saveEGOInfo.UserId = userId;

            var updatingSave = await _savedInfoService.FindSavedInfoById(saveEGOInfo.Id)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);

            var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(updatingSave.UserId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

            var newSavedInfo = await _savedInfoService.UpdateSavedInfo(saveEGOInfo, SaveData.SaveInfo.ImageIds, SaveData.ExpectedSaveTime) ?? throw new NotFoundException(ApiErrors.SaveUpdateFailed);

            return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(newSavedInfo), "Save has been updated"));
        }

        [HttpPatch("{SaveId}/name")]
        [EnableCors("AllowOrigin")]
        [Authorize]
        [ValidationFilter<RenameSaveRequestDTO>]
        public async Task<ActionResult<ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>>> RenameSave(Guid SaveId,
            [FromBody] RenameSaveRequestDTO request)
        {
            var save = await _savedInfoService.FindSavedInfoById(SaveId)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);

            var authResult = await _authorizationService.AuthorizeAsync(User, new OwnedResource(save.UserId), "SameUser");
            if (!authResult.Succeeded) throw new ForbiddenException(ApiErrors.ResourceNotOwned);

            var renamed = await _savedInfoService.RenameSavedInfo(SaveId, request.Name)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);

            return Ok(ApiResponse<SaveInfoResponseDTO<SavedEgoRequestDTO>>.Ok(
                _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(renamed), "Save has been renamed"));
        }
    }
}
