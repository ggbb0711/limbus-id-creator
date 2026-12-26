using System.Text.Json;
using Moq;
using Server.Features.Images.Enum;
using Server.Features.Post;
using Server.Features.Post.DTO;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Features.SaveInfo.Service;
using Server.Shared.Exception;
using Server.Shared.Model;
using Server.Tests.Features.SaveInfo;
using PostModel = Server.Shared.Model.Post;

namespace Server.Tests.Features.Post.Service
{
    public class PostCardBuilderTest
    {
        private readonly Mock<ISaveService> _saves = new();

        private PostCardBuilder CreateBuilder() => new(_saves.Object, SaveTestData.IdMapper, SaveTestData.EgoMapper);

        private Save Stored(SavedInfoRequestDTO<SavedIDRequestDTO> request, Guid userId)
        {
            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(request), userId);
            _saves.Setup(s => s.FindById(save.Id, SaveType.Identity, true)).ReturnsAsync(save);
            return save;
        }

        private Save IdSave(Guid userId, int pageCount = 1)
        {
            var skills = SaveTestData.Skills();
            return Stored(SaveTestData.IdRequest(skills: skills, pages: [.. Enumerable.Range(0, pageCount).Select(_ => SaveTestData.CoverPage(skills))]), userId);
        }

        private Save EgoSave(Guid userId)
        {
            var save = SaveTestData.StoredSave(SaveTestData.EgoMapper.ToSave(SaveTestData.EgoRequest()), userId);
            _saves.Setup(s => s.FindById(save.Id, SaveType.Ego, true)).ReturnsAsync(save);
            return save;
        }

        private static PageRequestDTO Page(IEnumerable<SkillRequestBase> shown, IEnumerable<SkillRequestBase> hidden) => new()
        {
            Id = Guid.NewGuid(),
            PreviewImg = SaveTestData.PreviewUrl,
            Skills = [.. shown.Select(s => new PageSkillRequestDTO { SkillId = s.InputId }), .. hidden.Select(s => new PageSkillRequestDTO { SkillId = s.InputId, Hidden = true })],
        };

        private static string Uses(SkillRequestBase effect) => $"""<p>apply <span data-status-effect="ce:{effect.InputId}" data-name="x"></span></p>""";

        private static List<Guid> SkillIds(PostCard card) =>
            [.. JsonDocument.Parse(card.Snapshot).RootElement.GetProperty("skillDetails").EnumerateArray().Select(s => s.GetProperty("inputId").GetGuid())];

        private static List<Guid> Pages(Save save) => [.. save.Card!.Pages.OrderBy(p => p.Position).Select(p => p.Id)];

        private static PostCardRequestDTO Request(Save save) => new() { SaveId = save.Id, Type = save.Type };

        [Fact]
        public async Task BuildAsync_CopiesEachSaveInRequestOrder_WithEveryPageAsASlide()
        {
            var userId = Guid.NewGuid();
            var id = IdSave(userId, 2);
            var ego = EgoSave(userId);

            var cards = await CreateBuilder().BuildAsync(userId, [Request(ego), Request(id)], []);

            Assert.Equal([SaveType.Ego, SaveType.Identity], cards.Select(c => c.Type));
            Assert.Equal([ego.Id, id.Id], cards.Select(c => c.SaveId!.Value));
            Assert.Equal([0, 1, 2], cards.SelectMany(c => c.Slides).Select(s => s.Position));
            Assert.Equal(Pages(id), cards[1].Slides.Select(s => s.PageId!.Value));
            var idJson = JsonDocument.Parse(cards[1].Snapshot).RootElement;
            Assert.Equal("Ishmael", idJson.GetProperty("name").GetString());
            Assert.Equal(2, idJson.GetProperty("pages").GetArrayLength());
            Assert.Equal("WAW", JsonDocument.Parse(cards[0].Snapshot).RootElement.GetProperty("egoLevel").GetString());
        }

        [Fact]
        public async Task BuildAsync_OrdersSlidesOfDifferentSavesAsRequested_AndKeepsOnlyTheChosenPages()
        {
            var userId = Guid.NewGuid();
            var first = IdSave(userId, 3);
            var second = IdSave(userId, 2);
            var a = Pages(first);
            var b = Pages(second);

            var cards = await CreateBuilder().BuildAsync(userId, [Request(first), Request(second)],
            [
                new PostSlideRequestDTO { SaveId = second.Id, PageId = b[1] },
                new PostSlideRequestDTO { SaveId = first.Id, PageId = a[2] },
                new PostSlideRequestDTO { SaveId = first.Id, PageId = a[0] },
            ]);

            var slides = cards.SelectMany(c => c.Slides).OrderBy(s => s.Position).Select(s => s.PageId!.Value);
            Assert.Equal([b[1], a[2], a[0]], slides);
            var pages = JsonDocument.Parse(cards[0].Snapshot).RootElement.GetProperty("pages").EnumerateArray().Select(p => p.GetProperty("id").GetGuid());
            Assert.Equal([a[2], a[0]], pages);
        }

        [Theory]
        [InlineData(4, false)]
        [InlineData(5, true)]
        public async Task BuildAsync_AllowsAtMostSixteenSlides(int lastSavePages, bool throws)
        {
            var userId = Guid.NewGuid();
            Save[] saves = [IdSave(userId, 6), IdSave(userId, 6), IdSave(userId, lastSavePages)];

            var build = () => CreateBuilder().BuildAsync(userId, [.. saves.Select(Request)], []);

            if (throws)
                Assert.Equal(ApiErrors.PostTooManySlides.Code, (await Assert.ThrowsAsync<BadRequestException>(build)).ErrorCode);
            else
                Assert.Equal(16, (await build()).SelectMany(c => c.Slides).Count());
        }

        [Fact]
        public void FromSave_KeepsOnlySkillsShownOnTheChosenPages()
        {
            var skills = SaveTestData.Skills();
            var shown = skills[0];
            var hiddenEverywhere = skills[1];
            var onOtherPage = skills[2];
            var chosen = Page([shown], [hiddenEverywhere, onOtherPage]);
            var other = Page([onOtherPage], [shown, hiddenEverywhere]);
            var save = Stored(SaveTestData.IdRequest(skills: skills, pages: [chosen, other]), Guid.NewGuid());

            var card = CreateBuilder().FromSave(save, [chosen.Id]);

            Assert.Equal([shown.InputId], SkillIds(card));
            var page = JsonDocument.Parse(card.Snapshot).RootElement.GetProperty("pages").EnumerateArray().Single();
            Assert.Equal([shown.InputId], page.GetProperty("skills").EnumerateArray().Select(s => s.GetProperty("skillId").GetGuid()));
            Assert.Empty(JsonDocument.Parse(card.Snapshot).RootElement.GetProperty("imageIds").EnumerateObject());
        }

        [Fact]
        public void ShownCard_KeepsEveryPageAndTheSkillsShownOnAnyOfThem()
        {
            var skills = SaveTestData.Skills();
            var first = Page([skills[0]], [skills[1], skills[2]]);
            var second = Page([skills[2]], [skills[0], skills[1]]);
            var save = Stored(SaveTestData.IdRequest(skills: skills, pages: [first, second]), Guid.NewGuid());

            var card = CreateBuilder().ShownCard(save);

            Assert.Equal([skills[0].InputId, skills[2].InputId], card.SkillDetails.Select(skill => skill.InputId).OrderBy(id => skills.FindIndex(s => s.InputId == id)));
            Assert.Equal([first.Id, second.Id], card.Pages.Select(page => page.Id));
            Assert.Empty(card.ImageIds);
        }

        [Fact]
        public void FromSave_KeepsCustomEffectsTheIncludedTextUses_EvenWhenHiddenOrOnOtherPages()
        {
            var skills = SaveTestData.Skills();
            var attack = (RequestOffenseSkill)skills[0];
            var used = (RequestCustomEffect)skills[3];
            var usedByUsed = new RequestCustomEffect { InputId = Guid.NewGuid(), Type = SkillType.CustomEffect, Name = "Rupture" };
            var unused = new RequestCustomEffect { InputId = Guid.NewGuid(), Type = SkillType.CustomEffect, Name = "Sinking" };
            attack.SkillEffect = Uses(used);
            used.Effect = Uses(usedByUsed);
            skills.AddRange([usedByUsed, unused]);
            var chosen = Page([attack], [used, unused]);
            var other = Page([usedByUsed], []);
            var save = Stored(SaveTestData.IdRequest(skills: skills, pages: [chosen, other]), Guid.NewGuid());

            var card = CreateBuilder().FromSave(save, [chosen.Id]);

            Assert.Equal([attack.InputId, used.InputId, usedByUsed.InputId], SkillIds(card));
        }

        [Fact]
        public void FromSave_LinksOnlyTheImagesTheSnapshotShows()
        {
            var skills = SaveTestData.Skills();
            var hiddenWithImage = skills[0];
            var save = Stored(SaveTestData.IdRequest(skills: skills, pages: [Page([skills[1]], [hiddenWithImage])]), Guid.NewGuid());
            var skillImage = save.Card!.Skills.Single(s => s.Id == hiddenWithImage.InputId).ImageId;

            var card = CreateBuilder().FromSave(save, Pages(save));

            var linked = card.Images.Select(i => i.ImageObjId).ToList();
            Assert.DoesNotContain(skillImage!.Value, linked);
            Assert.Contains(save.Card.SplashArtId!.Value, linked);
            Assert.Contains(save.Card.Pages.Single().PreviewId!.Value, linked);
            Assert.Equal(save.Card.Pages.Single().PreviewId, Assert.Single(card.Slides).ImageId);
        }

        [Fact]
        public void FromSave_ThrowsBadRequest_WhenAPageIsNotInTheSave()
        {
            var save = IdSave(Guid.NewGuid());

            var error = Assert.Throws<BadRequestException>(() => CreateBuilder().FromSave(save, [Guid.NewGuid()]));
            Assert.Equal(ApiErrors.PostPageNotFound.Code, error.ErrorCode);
        }

        [Fact]
        public async Task BuildAsync_ThrowsNotFound_WhenTheSaveIsMissing()
        {
            await Assert.ThrowsAsync<NotFoundException>(() => CreateBuilder().BuildAsync(Guid.NewGuid(),
                [new PostCardRequestDTO { SaveId = Guid.NewGuid(), Type = SaveType.Identity }], []));
        }

        [Fact]
        public async Task BuildAsync_ThrowsForbidden_WhenTheSaveBelongsToAnotherUser()
        {
            var save = IdSave(Guid.NewGuid());

            await Assert.ThrowsAsync<ForbiddenException>(() => CreateBuilder().BuildAsync(Guid.NewGuid(), [Request(save)], []));
        }

        [Fact]
        public async Task BuildAsync_ThrowsConflict_WhenAnImageIsStillPending()
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId);
            save.Card!.SplashArt!.Status = ImageStatus.Pending;

            var error = await Assert.ThrowsAsync<ConflictException>(() => CreateBuilder().BuildAsync(userId, [Request(save)], []));
            Assert.Equal(ApiErrors.SaveImagesPending.Code, error.ErrorCode);
        }

        [Fact]
        public async Task BuildAsync_ThrowsBadRequest_WhenAPageHasNoPreview()
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId);
            save.Card!.Pages.Single().Preview = null;

            var error = await Assert.ThrowsAsync<BadRequestException>(() => CreateBuilder().BuildAsync(userId, [Request(save)], []));
            Assert.Equal(ApiErrors.SavePreviewMissing.Code, error.ErrorCode);
        }

        private async Task<(PostModel Post, Save Save)> PostOf(int pageCount)
        {
            var userId = Guid.NewGuid();
            var save = IdSave(userId, pageCount);
            var cards = await CreateBuilder().BuildAsync(userId, [Request(save)], []);
            var card = cards.Single();
            card.Id = Guid.NewGuid();
            foreach (var slide in card.Slides) slide.PostCardId = card.Id;
            return (new PostModel { Cards = cards, Slides = [.. card.Slides] }, save);
        }

        [Fact]
        public async Task RefreshAsync_WritesTheCurrentSave_AndDoesNotAddNewPages()
        {
            var (post, save) = await PostOf(1);
            save.Card!.Name = "Renamed";
            save.Card.Pages.Add(new SavePage { Id = Guid.NewGuid(), Position = 1, Preview = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "new" } });
            Assert.Equal("Ishmael", JsonDocument.Parse(post.Cards.Single().Snapshot).RootElement.GetProperty("name").GetString());

            await CreateBuilder().RefreshAsync(post);

            Assert.Equal("Renamed", JsonDocument.Parse(post.Cards.Single().Snapshot).RootElement.GetProperty("name").GetString());
            Assert.Single(post.Slides);
        }

        [Fact]
        public async Task RefreshAsync_AddsTheChosenNewPagesAtTheEnd()
        {
            var (post, save) = await PostOf(1);
            var added = new SavePage { Id = Guid.NewGuid(), Position = 1, Preview = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "new" } };
            var other = new SavePage { Id = Guid.NewGuid(), Position = 2, Preview = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "other" } };
            save.Card!.Pages.Add(added);
            save.Card.Pages.Add(other);

            await CreateBuilder().RefreshAsync(post, [added.Id]);

            var slides = post.Slides.OrderBy(slide => slide.Position).ToList();
            Assert.Equal(2, slides.Count);
            Assert.Equal(added.Id, slides[1].PageId);
            Assert.Equal(added.Preview.Id, slides[1].ImageId);
            Assert.Equal(post.Cards.Single().Id, slides[1].PostCardId);
            Assert.Equal(1, slides[1].Position);
        }

        [Fact]
        public async Task RefreshAsync_Throws_WhenAddedPagesGoPastTheSlideLimit()
        {
            var (post, save) = await PostOf(PostRules.MaxSlides);
            var added = new SavePage { Id = Guid.NewGuid(), Position = PostRules.MaxSlides, Preview = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "new" } };
            save.Card!.Pages.Add(added);

            await Assert.ThrowsAsync<BadRequestException>(() => CreateBuilder().RefreshAsync(post, [added.Id]));
        }

        [Fact]
        public async Task RefreshAsync_DropsTheSlidesOfDeletedPages()
        {
            var (post, save) = await PostOf(2);
            var deleted = save.Card!.Pages.OrderBy(p => p.Position).First();
            save.Card.Pages.Remove(deleted);

            await CreateBuilder().RefreshAsync(post);

            var slide = Assert.Single(post.Slides);
            Assert.NotEqual(deleted.Id, slide.PageId);
            Assert.Equal(0, slide.Position);
        }

        [Fact]
        public async Task RefreshAsync_KeepsTheLastSnapshot_WhenTheSaveWasDeleted()
        {
            var (post, save) = await PostOf(1);
            var before = post.Cards.Single().Snapshot;
            _saves.Setup(s => s.FindById(save.Id, SaveType.Identity, true)).ReturnsAsync((Save?)null);

            await CreateBuilder().RefreshAsync(post);

            Assert.Equal(before, post.Cards.Single().Snapshot);
            Assert.Single(post.Slides);
        }
    }
}
