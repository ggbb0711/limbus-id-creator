using AutoMapper;
using Microsoft.AspNetCore.Authorization;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Service;
using Server.Shared.Filter;

namespace Server.Features.SaveInfo
{
    [ValidationFilter<SavedEgoRequestDTO>]
    public class SaveEGOInfoController(
        ISaveService saveService,
        IPostService postService,
        IAuthorizationService authorizationService,
        ISaveDtoMapper<SavedEgoRequestDTO> saveMapper,
        IMapper mapper) : SaveControllerBase<SavedEgoRequestDTO>(saveService, postService, authorizationService, saveMapper, mapper)
    {
    }
}
