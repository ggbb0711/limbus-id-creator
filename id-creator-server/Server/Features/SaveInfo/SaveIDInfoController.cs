using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Service;
using Server.Shared.Filter;

namespace Server.Features.SaveInfo
{
    [ValidationFilter<SavedIDRequestDTO>]
    public class SaveIDInfoController(
        ISaveService saveService,
        IPostService postService,
        IAuthorizationService authorizationService,
        ISaveDtoMapper<SavedIDRequestDTO> saveMapper,
        IMapper mapper) : SaveControllerBase<SavedIDRequestDTO>(saveService, postService, authorizationService, saveMapper, mapper)
    {
    }
}
