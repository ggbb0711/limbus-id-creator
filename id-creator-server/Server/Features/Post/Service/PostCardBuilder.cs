using System.Text.Json;
using Server.Features.Images.Enum;
using Server.Features.Post.DTO;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Features.Post.Service
{
    public class PostCardBuilder(
        ISaveService saves,
        ISaveDtoMapper<SavedIDRequestDTO> idMapper,
        ISaveDtoMapper<SavedEgoRequestDTO> egoMapper) : IPostCardBuilder
    {
        public async Task<List<PostCard>> BuildAsync(Guid userId, IReadOnlyList<PostCardRequestDTO> cards)
        {
            var built = new List<PostCard>();
            for (var position = 0; position < cards.Count; position++)
            {
                var request = cards[position];
                var save = await saves.FindById(request.SaveId, request.Type, true)
                    ?? throw new NotFoundException(ApiErrors.SaveNotFound);
                if (save.UserId != userId) throw new ForbiddenException(ApiErrors.ResourceNotOwned);
                built.Add(FromSave(save, position));
            }
            return built;
        }

        public PostCard FromSave(Save save, int position)
        {
            var card = save.Card!;
            var images = card.ImagesOf().Select(image => image.Image).ToList();
            if (images.Any(image => image.Status == ImageStatus.Pending)) throw new ConflictException(ApiErrors.SaveImagesPending);

            object? saveInfo = save.Type == SaveType.Identity ? idMapper.ToResponse(save).SaveInfo : egoMapper.ToResponse(save).SaveInfo;
            var preview = card.Pages.OrderBy(p => p.Position).FirstOrDefault()?.Preview
                ?? throw new BadRequestException(ApiErrors.SavePreviewMissing);
            return new PostCard
            {
                Type = save.Type,
                SaveId = save.Id,
                PreviewId = preview.Id,
                Preview = preview,
                Position = position,
                SaveInfo = JsonSerializer.Serialize(saveInfo, saveInfo!.GetType(), PostCardJson.Options),
                Images = [.. images.Select(image => image.Id).Distinct().Select(imageId => new PostCardImage { ImageObjId = imageId })],
            };
        }
    }
}
