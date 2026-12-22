

using System.Text.Json;
using AutoMapper;
using Server.Shared.Model;

namespace Server.Features.Post.DTO
{
    public class PostProfile : Profile
    {
        public PostProfile()
        {
            CreateMap<PostRequestDTO, PostModel>()
                .ForMember(dest => dest.Images, opt => opt.Ignore())
                .ForMember(dest => dest.Cards, opt => opt.Ignore())
                .ForMember(dest => dest.Tags, opt => opt.MapFrom(p => p.Tags.Select(t =>
                    new Tag()
                    {
                        TagName = t,
                    })));

            CreateMap<PostModel, PostListItemDTO>()
                .ForMember(dest => dest.Created, opt => opt.MapFrom(p => p.CreatedAt))
                .ForMember(dest => dest.Updated, opt => opt.MapFrom(p => p.EditedAt))
                .ForMember(dest => dest.ImagesAttach, opt => opt.MapFrom(p => VisibleImageUrls(p)))
                .ForMember(dest => dest.UserIcon, opt => opt.MapFrom(p => p.User.UserIcon.Url))
                .ForMember(dest => dest.UserName, opt => opt.MapFrom(p => p.User.UserName))
                .ForMember(dest => dest.Tags, opt => opt.MapFrom(p => p.Tags.Select(t => t.TagName.Replace(" ", "_"))))
                .ForMember(dest => dest.HasCards, opt => opt.MapFrom((p, _, _, context) => IsInPostIdsWithCards(p, context)));

            CreateMap<PostModel, PostResponseDTO>()
                .IncludeBase<PostModel, PostListItemDTO>()
                .ForMember(dest => dest.HasCards, opt => opt.MapFrom(p => p.Cards.Count > 0))
                .ForMember(dest => dest.Slides, opt => opt.MapFrom((p, _, _, context) => MergeCardInfoAndImages(p, context)));

            CreateMap<PostModel, LinkedPostDTO>();

            CreateMap<PostCard, PostCardResponseDTO>()
                .ForMember(dest => dest.ImageUrl, opt => opt.MapFrom(c => c.Preview == null ? "" : c.Preview.Url))
                .ForMember(dest => dest.SaveInfo, opt => opt.MapFrom(c => JsonSerializer.Deserialize<JsonElement>(c.SaveInfo, (JsonSerializerOptions?)null)));
        }

        public const string PostIdsWithCards = nameof(PostIdsWithCards);

        private static List<string> VisibleImageUrls(PostModel post) =>
            [.. post.Images.OrderBy(i => i.Position).Select(i => i.Image.Url)];

        private static bool IsInPostIdsWithCards(PostModel post, ResolutionContext context) =>
            context.TryGetItems(out var items)
            && items.TryGetValue(PostIdsWithCards, out var ids)
            && ids is IReadOnlyCollection<Guid> postIds
            && postIds.Contains(post.Id);

        private static List<PostSlideDTO> MergeCardInfoAndImages(PostModel post, ResolutionContext context)
        {
            var remaining = post.Cards.OrderBy(c => c.Position).ToList();
            return [.. post.Images.OrderBy(i => i.Position).Select(image =>
            {
                var card = remaining.FirstOrDefault(c => c.PreviewId == image.ImageObjId);
                if (card != null) remaining.Remove(card);
                return new PostSlideDTO
                {
                    ImageUrl = image.Image.Url,
                    Card = card == null ? null : context.Mapper.Map<PostCardResponseDTO>(card),
                };
            })];
        }
    }
}
