using System.Text.Json;
using System.Text.RegularExpressions;
using Server.Features.Images.Enum;
using Server.Features.Post.DTO;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Model;

namespace Server.Features.Post.Service
{
    public class PostCardBuilder(
        ISaveService saves,
        ISaveDtoMapper<SavedIDRequestDTO> idMapper,
        ISaveDtoMapper<SavedEgoRequestDTO> egoMapper) : IPostCardBuilder
    {
        private static readonly Regex CustomEffectId = new(@"ce:([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})", RegexOptions.Compiled);

        public async Task<List<PostCard>> BuildAsync(Guid userId, IReadOnlyList<PostCardRequestDTO> cards, IReadOnlyList<PostSlideRequestDTO> slides)
        {
            var built = new List<PostCard>();
            foreach (var request in cards)
            {
                var save = await FindOwnedSave(userId, request.SaveId, request.Type);
                var pageIds = slides.Count == 0
                    ? [.. save.Card!.Pages.OrderBy(p => p.Position).Select(p => p.Id)]
                    : slides.Where(s => s.SaveId == request.SaveId).Select(s => s.PageId).ToList();
                built.Add(FromSave(save, pageIds));
            }
            var ordered = slides.Count == 0
                ? built.SelectMany(card => card.Slides).ToList()
                : [.. slides.Select(request => built.SelectMany(card => card.Slides).First(s => s.Card!.SaveId == request.SaveId && s.PageId == request.PageId))];
            if (ordered.Count > PostRules.MaxSlides) throw new BadRequestException(ApiErrors.PostTooManySlides);
            for (var position = 0; position < ordered.Count; position++)
                ordered[position].Position = position;
            return built;
        }

        public async Task<Save> FindOwnedSave(Guid userId, Guid saveId, SaveType type)
        {
            var save = await saves.FindById(saveId, type, true)
                ?? throw new NotFoundException(ApiErrors.SaveNotFound);
            if (save.UserId != userId) throw new ForbiddenException(ApiErrors.ResourceNotOwned);
            return save;
        }

        public PostCard FromSave(Save save, IReadOnlyList<Guid> pageIds)
        {
            var card = save.Card!;
            var pages = pageIds.Select(id => card.Pages.FirstOrDefault(p => p.Id == id)
                ?? throw new BadRequestException(ApiErrors.PostPageNotFound)).ToList();
            if (pages.Count == 0) throw new BadRequestException(ApiErrors.PostPageNotFound);
            if (pages.Any(page => page.Preview == null)) throw new BadRequestException(ApiErrors.SavePreviewMissing);

            var snapshot = FullSnapshot(save);
            var skillIds = KeepShownSkills(snapshot, pageIds);
            var images = ImagesOf(card, pages, skillIds);
            if (images.Any(image => image.Status == ImageStatus.Pending)) throw new ConflictException(ApiErrors.SaveImagesPending);

            var postCard = new PostCard
            {
                Type = save.Type,
                SaveId = save.Id,
                Snapshot = JsonSerializer.Serialize(snapshot, snapshot.GetType(), PostCardJson.Options),
                Images = [.. images.Select(image => image.Id).Distinct().Select(imageId => new PostCardImage { ImageObjId = imageId })],
            };
            postCard.Slides = [.. pages.Select((page, position) => new PostSlide
            {
                Card = postCard,
                PageId = page.Id,
                Position = position,
                ImageId = page.Preview!.Id,
                Image = page.Preview,
            })];
            return postCard;
        }

        public async Task RefreshAsync(PostModel post, IReadOnlyCollection<Guid>? addPageIds = null)
        {
            var added = addPageIds ?? [];
            foreach (var card in post.Cards.Where(card => card.SaveId != null).ToList())
            {
                var save = await saves.FindById(card.SaveId!.Value, card.Type, true);
                if (save?.Card == null) continue;
                var slides = post.Slides.Where(slide => slide.PostCardId == card.Id).ToList();
                var kept = slides.Where(slide => save.Card.Pages.Any(page => page.Id == slide.PageId)).ToList();
                foreach (var slide in slides.Except(kept))
                    post.Slides.Remove(slide);
                if (kept.Count == 0)
                {
                    post.Cards.Remove(card);
                    continue;
                }
                var newPages = save.Card.Pages.OrderBy(page => page.Position)
                    .Where(page => added.Contains(page.Id) && kept.All(slide => slide.PageId != page.Id)).ToList();
                var nextPosition = post.Slides.Count == 0 ? 0 : post.Slides.Max(slide => slide.Position) + 1;
                foreach (var page in newPages)
                {
                    var slide = new PostSlide { Card = card, PostCardId = card.Id, PageId = page.Id, Position = nextPosition++ };
                    post.Slides.Add(slide);
                    kept.Add(slide);
                }
                if (post.Slides.Count > PostRules.MaxSlides) throw new BadRequestException(ApiErrors.PostTooManySlides);
                var fresh = FromSave(save, [.. kept.OrderBy(slide => slide.Position).Select(slide => slide.PageId!.Value)]);
                card.Snapshot = fresh.Snapshot;
                foreach (var image in card.Images.Where(image => fresh.Images.All(f => f.ImageObjId != image.ImageObjId)).ToList())
                    card.Images.Remove(image);
                foreach (var image in fresh.Images.Where(image => card.Images.All(c => c.ImageObjId != image.ImageObjId)))
                    card.Images.Add(image);
                foreach (var slide in kept)
                {
                    var page = fresh.Slides.First(f => f.PageId == slide.PageId);
                    slide.ImageId = page.ImageId;
                    slide.Image = page.Image;
                }
            }
            var position = 0;
            foreach (var slide in post.Slides.OrderBy(slide => slide.Position))
                slide.Position = position++;
        }

        public ICardRequestDTO ShownCard(Save save)
        {
            var snapshot = FullSnapshot(save);
            KeepShownSkills(snapshot, [.. snapshot.Pages.Select(page => page.Id)]);
            return snapshot;
        }

        private ICardRequestDTO FullSnapshot(Save save) =>
            save.Type == SaveType.Identity ? idMapper.ToResponse(save).SaveInfo! : egoMapper.ToResponse(save).SaveInfo!;

        private static HashSet<Guid> KeepShownSkills(ICardRequestDTO snapshot, IReadOnlyList<Guid> pageIds)
        {
            snapshot.Pages = [.. pageIds.Select(id => snapshot.Pages.First(page => page.Id == id))];
            var included = snapshot.Pages.SelectMany(page => page.Skills).Where(skill => !skill.Hidden).Select(skill => skill.SkillId).ToHashSet();
            var customEffects = snapshot.SkillDetails.Where(skill => skill.Type == SkillType.CustomEffect).ToDictionary(skill => skill.InputId);
            var pending = new Queue<Guid>(included);
            while (pending.Count > 0)
            {
                var skillId = pending.Dequeue();
                var skill = snapshot.SkillDetails.First(s => s.InputId == skillId);
                foreach (Match match in CustomEffectId.Matches(skill.EffectText()))
                {
                    var id = Guid.Parse(match.Groups[1].Value);
                    if (customEffects.ContainsKey(id) && included.Add(id)) pending.Enqueue(id);
                }
            }
            snapshot.SkillDetails = [.. snapshot.SkillDetails.Where(skill => included.Contains(skill.InputId))];
            foreach (var page in snapshot.Pages)
                page.Skills = [.. page.Skills.Where(skill => included.Contains(skill.SkillId))];
            snapshot.ImageIds = [];
            return included;
        }

        private static List<ImageObj> ImagesOf(SaveCard card, List<SavePage> pages, HashSet<Guid> skillIds) =>
        [
            .. pages.Select(page => page.Preview!),
            .. new[] { card.SplashArt, card.SinnerIcon }.OfType<ImageObj>(),
            .. card.Skills.Where(skill => skillIds.Contains(skill.Id)).Select(skill => skill.Image).OfType<ImageObj>(),
        ];
    }
}
