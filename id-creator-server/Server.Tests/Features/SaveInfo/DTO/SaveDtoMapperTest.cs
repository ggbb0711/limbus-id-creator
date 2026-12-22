using System.Text.Json;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.Data;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class SaveDtoMapperTest
    {
        private static string Json<T>(T dto) where T : ICardRequestDTO
        {
            dto.ImageIds = [];
            foreach (var skill in dto.SkillDetails)
            {
                if (skill is ActiveSkillRequestBase active) active.SkillImageId = Guid.Empty;
                if (skill is RequestCustomEffect custom) custom.CustomImgId = Guid.Empty;
            }
            return JsonSerializer.Serialize(dto, PostCardJson.Options);
        }

        [Fact]
        public void Identity_RoundTripsEveryField()
        {
            var request = SaveTestData.IdRequest();
            var expected = Json(request.SaveInfo);

            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(request), Guid.NewGuid());
            var response = SaveTestData.IdMapper.ToResponse(save);

            Assert.Equal(expected, Json(response.SaveInfo!));
            Assert.Equal(SaveTestData.PreviewUrl, response.PreviewImg);
            Assert.Equal(request.Name, response.Name);
        }

        [Fact]
        public void Ego_RoundTripsEveryField()
        {
            var request = SaveTestData.EgoRequest();
            var expected = Json(request.SaveInfo);

            var save = SaveTestData.StoredSave(SaveTestData.EgoMapper.ToSave(request), Guid.NewGuid());
            var response = SaveTestData.EgoMapper.ToResponse(save);

            Assert.Equal(expected, Json(response.SaveInfo!));
        }

        [Fact]
        public void ToSave_KeepsEachPagesSettingsAndSkillOrder()
        {
            var skills = SaveTestData.Skills();
            var cover = SaveTestData.CoverPage(skills);
            var details = new PageRequestDTO
            {
                Id = Guid.NewGuid(),
                Name = "Skills",
                Layout = CardLayout.Horizontal,
                Width = 1440,
                Height = 1000,
                SplashArtMode = SplashArtMode.Background,
                HideStats = true,
                IsPreview = true,
                Skills = [.. skills.AsEnumerable().Reverse().Select((skill, i) => new PageSkillRequestDTO { SkillId = skill.InputId, Hidden = i == 0, Shortened = i == 1 })],
            };
            var request = SaveTestData.IdRequest(skills: skills, pages: [cover, details]);

            var save = SaveTestData.IdMapper.ToSave(request);

            Assert.Equal(SaveType.Identity, save.Type);
            Assert.Equal([(cover.Id, 0), (details.Id, 1)], save.Card!.Pages.Select(p => (p.Id, p.Position)));
            var first = save.Card.Pages.First();
            Assert.Equal((CardLayout.Vertical, 2000, 1200, 1.5, 10.0, 20.0), (first.Layout, first.Width, first.Height, first.SplashArtScale, first.SplashArtX, first.SplashArtY));
            Assert.Equal(SaveTestData.PreviewUrl, first.Preview!.SourceUrl);
            Assert.Equal(skills.Select(s => s.InputId), first.Skills.OrderBy(s => s.Position).Select(s => s.SkillId));
            var second = save.Card.Pages.Last();
            Assert.Equal((SplashArtMode.Background, true, true, (ImageObj?)null), (second.SplashArtMode, second.HideStats, second.IsPreview, second.Preview));
            Assert.False(first.IsPreview);
            var ordered = second.Skills.OrderBy(s => s.Position).ToList();
            Assert.Equal(skills.AsEnumerable().Reverse().Select(s => s.InputId), ordered.Select(s => s.SkillId));
            Assert.Equal((true, false), (ordered[0].IsHidden, ordered[0].IsShortened));
            Assert.Equal((false, true), (ordered[1].IsHidden, ordered[1].IsShortened));
            Assert.All(second.Skills, s => Assert.Equal(second.Id, s.PageId));
        }

        [Fact]
        public void ToSave_AddsSkillsAPageLeavesOut_HiddenAtTheEnd()
        {
            var skills = SaveTestData.Skills();
            var page = SaveTestData.CoverPage(skills.Take(2));

            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(skills: skills, pages: [page]));

            var ordered = save.Card!.Pages.Single().Skills.OrderBy(s => s.Position).ToList();
            Assert.Equal(skills.Select(s => s.InputId), ordered.Select(s => s.SkillId));
            Assert.Equal([false, false, true, true, true], ordered.Select(s => s.IsHidden));
        }

        [Fact]
        public void ToSave_StoresFixedValuesAsEnumNames()
        {
            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest());

            var stats = SaveJson.Read<IdentityStats>(save.Card!.Stats);
            Assert.Equal(Rarity.Three, stats.Rarity);
            Assert.Contains("\"rarity\":\"Three\"", save.Card.Stats);
            var offense = save.Card.Skills.Single(s => s.Type == SkillType.OffenseSkill);
            Assert.Contains("\"skillFrame\":\"Two\"", offense.Data);
            Assert.Contains("\"skillAffinity\":\"Gloom\"", offense.Data);
        }

        [Fact]
        public void ToSave_LeavesEmptyImageSlotsEmpty()
        {
            var request = SaveTestData.EgoRequest();

            var save = SaveTestData.EgoMapper.ToSave(request);
            var response = SaveTestData.EgoMapper.ToResponse(SaveTestData.StoredSave(save, Guid.NewGuid()));

            Assert.Null(save.Card!.SplashArt);
            Assert.Null(save.Card.Skills.Single().Image);
            Assert.Equal("", response.SaveInfo!.SplashArt);
        }

        [Theory]
        [InlineData("Bogus", "Wrath")]
        [InlineData("1", "Wrath")]
        [InlineData("None", "None")]
        public void UnknownAffinity_BecomesTheDefault(string affinity, string expected)
        {
            var skill = new RequestOffenseSkill { InputId = Guid.NewGuid(), Type = SkillType.OffenseSkill, SkillAffinity = affinity, DamageType = "Fire", SkillFrame = "9" };

            var response = SaveTestData.IdMapper.ToResponse(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest(skills: [skill])));

            var mapped = Assert.IsType<RequestOffenseSkill>(Assert.Single(response.SaveInfo!.SkillDetails));
            Assert.Equal((expected, "Slash", "1"), (mapped.SkillAffinity, mapped.DamageType, mapped.SkillFrame));
        }

        [Theory]
        [InlineData("/Images/rarity/IDNumber2.webp", "/Images/rarity/IDNumber2.webp")]
        [InlineData("/Images/rarity/IDNumber7.webp", "/Images/rarity/IDNumber1.webp")]
        [InlineData("", "/Images/rarity/IDNumber1.webp")]
        public void Rarity_IsStoredAsARankAndShownAsItsImage(string path, string expected)
        {
            var request = SaveTestData.IdRequest();
            request.SaveInfo.Rarity = path;

            var response = SaveTestData.IdMapper.ToResponse(SaveTestData.IdMapper.ToSave(request));

            Assert.Equal(expected, response.SaveInfo!.Rarity);
        }

        [Fact]
        public void UnknownEgoLevel_BecomesZayin()
        {
            var request = SaveTestData.EgoRequest();
            request.SaveInfo.EgoLevel = "";

            var response = SaveTestData.EgoMapper.ToResponse(SaveTestData.EgoMapper.ToSave(request));

            Assert.Equal("ZAYIN", response.SaveInfo!.EgoLevel);
        }

        [Fact]
        public void ToResponse_OrdersSkillsByTheirPositionOnTheFirstPage()
        {
            var save = SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest());
            var page = save.Card!.Pages.Single();
            var reversed = page.Skills.OrderByDescending(s => s.Position).Select(s => s.SkillId).ToList();
            foreach (var skill in page.Skills) skill.Position = reversed.IndexOf(skill.SkillId);

            var response = SaveTestData.IdMapper.ToResponse(save);

            Assert.Equal(reversed, response.SaveInfo!.SkillDetails.Select(s => s.InputId));
        }

        [Fact]
        public void ToResponse_LeavesSaveInfoEmpty_WhenTheCardWasNotLoaded()
        {
            var response = SaveTestData.IdMapper.ToResponse(new Save { Id = Guid.NewGuid(), Name = "Only metadata" });

            Assert.Null(response.SaveInfo);
            Assert.Equal("", response.PreviewImg);
        }

        [Fact]
        public void ToResponse_ListsTheIdOfEachRemoteImageOnce()
        {
            var save = SaveTestData.StoredSave(SaveTestData.IdMapper.ToSave(SaveTestData.IdRequest()), Guid.NewGuid());

            var imageIds = SaveTestData.IdMapper.ToResponse(save).SaveInfo!.ImageIds;

            Assert.Equal(
                new[] { SaveTestData.PreviewUrl, SaveTestData.SplashUrl, SaveTestData.SkillImageUrl, SaveTestData.CustomImageUrl }.Order(),
                imageIds.Keys.Order());
            Assert.Equal(save.Card!.SplashArtId, imageIds[SaveTestData.SplashUrl]);
        }
    }
}
