using AutoMapper;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class SaveInfoProfileSavedIdMappingTest
    {
        private const string PreviewImgUrl = "preview.png";
        private const string SplashArtUrl = "splash.png";
        private const string SinnerIconUrl = "sinner.png";
        private const string OffenseSkillImageUrl = "offense.png";
        private const string DefenseSkillImageUrl = "defense.png";
        private const string CustomEffectImageUrl = "custom.png";
        private const string MentalEffectText = "Mental Effect Text";
        private const string TitleValue = "My Build";
        private const double HPValue = 123.5;
        private const CardLayout CardLayoutValue = CardLayout.Vertical;
        private const int CardWidthValue = 1800;
        private const int CardHeightValue = 1200;

        private readonly IMapper _mapper;
        private readonly SavedInfoRequestDTO<SavedIDRequestDTO> _request;
        private readonly SavedIDInfo _entity;
        private readonly SaveInfoResponseDTO<SavedIDRequestDTO> _response;

        private readonly Guid _offenseInputId = Guid.NewGuid();
        private readonly Guid _defenseInputId = Guid.NewGuid();
        private readonly Guid _passiveInputId = Guid.NewGuid();
        private readonly Guid _customInputId = Guid.NewGuid();
        private readonly Guid _mentalInputId = Guid.NewGuid();

        public SaveInfoProfileSavedIdMappingTest()
        {
            _mapper = new MapperConfiguration(cfg => cfg.AddProfile<SaveInfoProfile>()).CreateMapper();

            _request = new SavedInfoRequestDTO<SavedIDRequestDTO>
            {
                Id = Guid.NewGuid(),
                PreviewImg = PreviewImgUrl,
                SaveInfo = new SavedIDRequestDTO
                {
                    Title = TitleValue,
                    HP = HPValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SplashArt = SplashArtUrl,
                    SplashArtTranslation = new SplashArtTranslationObj(),
                    SinnerIcon = SinnerIconUrl,
                    Traits =
                    [
                        new TraitTagDTO { Value = "Plain" },
                        new TraitTagDTO { Value = "Gone", Crossed = true },
                    ],
                    SkillDetails =
                    [
                        new RequestPassiveSkill { InputId = _passiveInputId, Index = 0, Type = SkillType.PassiveSkill },
                        new RequestOffenseSkill { InputId = _offenseInputId, Index = 1, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                        new RequestMentalEffect { InputId = _mentalInputId, Index = 2, Type = SkillType.MentalEffect, Effect = MentalEffectText },
                        new RequestDefenseSkill { InputId = _defenseInputId, Index = 3, Type = SkillType.DefenseSkill, SkillImage = DefenseSkillImageUrl },
                        new RequestCustomEffect { InputId = _customInputId, Index = 4, Type = SkillType.CustomEffect, CustomImg = CustomEffectImageUrl },
                    ],
                },
            };

            _entity = _mapper.Map<SavedIDInfo>(_request);
            _response = _mapper.Map<SaveInfoResponseDTO<SavedIDRequestDTO>>(_entity);
        }

        private static void SyncGeneratedImageFields(ImageObj expected, ImageObj actual)
        {
            expected.Id = actual.Id;
            expected.CreatedAt = actual.CreatedAt;
            expected.Status = actual.Status;
        }

        [Fact]
        public void ForwardMap_AssignsEachSkillItsListPosition_IgnoringClientIndex()
        {
            var order = new List<SkillRequestBase>
            {
                new RequestDefenseSkill { InputId = _defenseInputId, Index = 0, Type = SkillType.DefenseSkill, SkillImage = DefenseSkillImageUrl },
                new RequestMentalEffect { InputId = _mentalInputId, Index = 0, Type = SkillType.MentalEffect, Effect = MentalEffectText },
                new RequestOffenseSkill { InputId = _offenseInputId, Index = 0, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                new RequestCustomEffect { InputId = _customInputId, Index = 0, Type = SkillType.CustomEffect, CustomImg = CustomEffectImageUrl },
                new RequestPassiveSkill { InputId = _passiveInputId, Index = 0, Type = SkillType.PassiveSkill },
            };
            _request.SaveInfo.SkillDetails = order;

            var response = _mapper.Map<SaveInfoResponseDTO<SavedIDRequestDTO>>(_mapper.Map<SavedIDInfo>(_request));

            Assert.Equal(order.Select(s => s.InputId), response.SaveInfo.SkillDetails.Select(s => s.InputId));
            Assert.Equal([0, 1, 2, 3, 4], response.SaveInfo.SkillDetails.Select(s => s.Index));
        }

        [Fact]
        public void ForwardMap_CopiesCardStyle()
        {
            Assert.Equal(CardLayoutValue, _entity.Saved.CardLayout);
            Assert.Equal(CardWidthValue, _entity.Saved.CardWidth);
            Assert.Equal(CardHeightValue, _entity.Saved.CardHeight);
        }

        [Fact]
        public void ReverseMap_RestoresCardStyle()
        {
            Assert.Equal(CardLayoutValue, _response.SaveInfo.CardLayout);
            Assert.Equal(CardWidthValue, _response.SaveInfo.CardWidth);
            Assert.Equal(CardHeightValue, _response.SaveInfo.CardHeight);
        }

        [Fact]
        public void ForwardMap_EncodesTraits_AsStrings() =>
            Assert.Equal(["""{"value":"Plain","crossed":false}""", """{"value":"Gone","crossed":true}"""], _entity.Saved.Traits);

        [Fact]
        public void RoundTrip_RestoresTraits_WithCrossedState()
        {
            Assert.Collection(_response.SaveInfo.Traits,
                t => { Assert.Equal("Plain", t.Value); Assert.False(t.Crossed); },
                t => { Assert.Equal("Gone", t.Value); Assert.True(t.Crossed); });
        }

        [Fact]
        public void ReverseMap_SkillDetails_OrderedByIndex() =>
            Assert.Equal([0, 1, 2, 3, 4], _response.SaveInfo.SkillDetails.Select(s => s.Index).ToList());

        [Fact]
        public void ForwardMap_LeavesEachImageAsAPlaceholderHoldingItsRequestUrl()
        {
            Assert.Equal(PreviewImgUrl, _entity.ImageAttach.SourceUrl);
            Assert.Equal(SplashArtUrl, _entity.Saved.SplashArt.SourceUrl);
            Assert.Equal(OffenseSkillImageUrl, _entity.Saved.Skill.OffenseSkills.Single().ImageAttach.SourceUrl);
        }

        [Fact]
        public void ReverseMap_LeavesSaveInfoEmpty_WhenTheSaveContentsWereNotLoaded()
        {
            var listed = new SavedIDInfo { Id = Guid.NewGuid(), ImageAttach = new ImageObj { StorageKey = "img/p.webp" } };

            var response = _mapper.Map<SaveInfoResponseDTO<SavedIDRequestDTO>>(listed);

            Assert.Null(response.SaveInfo);
            Assert.Equal("img/p.webp", response.PreviewImg);
        }

        [Fact]
        public void ReverseMap_ListsTheIdOfEachStoredOrRemoteImageOnce()
        {
            var stored = new ImageObj { Id = Guid.NewGuid(), StorageKey = "img/a.webp" };
            var remote = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "https://cdn.test/s.webp" };
            var entity = _mapper.Map<SavedIDInfo>(_request);
            entity.ImageAttach = stored;
            entity.Saved.SplashArt = remote;
            entity.Saved.SinnerIcon = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "/Images/sinner-icon/Yi_Sang_Icon.webp" };
            entity.Saved.Skill.OffenseSkills.Single().ImageAttach = remote;
            entity.Saved.Skill.DefenseSkills.Single().ImageAttach = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "data:image/png;base64,AAAA" };
            entity.Saved.Skill.CustomEffects.Single().ImageAttach = new ImageObj { Id = Guid.NewGuid(), SourceUrl = "" };

            var imageIds = _mapper.Map<SaveInfoResponseDTO<SavedIDRequestDTO>>(entity).SaveInfo.ImageIds;

            Assert.Equal(new Dictionary<string, Guid> { [stored.Url] = stored.Id, [remote.Url] = remote.Id }, imageIds);
        }

        [Fact]
        public void ForwardMap_ProducesExpectedEntity()
        {
            var expected = new SavedIDInfo
            {
                Id = _request.Id,
                ImageAttach = new ImageObj { Id = _request.Id, SourceUrl = PreviewImgUrl },
                SavedIdKey = _request.Id,
                Saved = new SavedId
                {
                    Id = _request.Id,
                    Title = TitleValue,
                    HP = HPValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SplashArt = new ImageObj { SourceUrl = SplashArtUrl },
                    SinnerIcon = new ImageObj { SourceUrl = SinnerIconUrl },
                    SavedSkillId = _request.Id,
                    Skill = new SavedSkill
                    {
                        Id = _request.Id,
                        OffenseSkills =
                        [
                            new OffenseSkill
                            {
                                Id = _offenseInputId,
                                Index = 1,
                                SavedSkillId = _request.Id,
                                ImageAttach = new ImageObj { SourceUrl = OffenseSkillImageUrl },
                            },
                        ],
                        DefenseSkills =
                        [
                            new DefenseSkill
                            {
                                Id = _defenseInputId,
                                Index = 3,
                                SavedSkillId = _request.Id,
                                SkillLabel = "SKILL",
                                ImageAttach = new ImageObj { SourceUrl = DefenseSkillImageUrl },
                            },
                        ],
                        PassiveSkills =
                        [
                            new PassiveSkill { Id = _passiveInputId, Index = 0, SavedSkillId = _request.Id },
                        ],
                        CustomEffects =
                        [
                            new CustomEffect
                            {
                                Id = _customInputId,
                                Index = 4,
                                SavedSkillId = _request.Id,
                                ImageAttach = new ImageObj { SourceUrl = CustomEffectImageUrl },
                            },
                        ],
                        MentalEffects =
                        [
                            new MentalEffect { Id = _mentalInputId, Index = 2, SavedSkillId = _request.Id, Effect = MentalEffectText },
                        ],
                    },
                },
            };

            SyncGeneratedImageFields(expected.ImageAttach, _entity.ImageAttach);
            SyncGeneratedImageFields(expected.Saved.SplashArt, _entity.Saved.SplashArt);
            SyncGeneratedImageFields(expected.Saved.SinnerIcon, _entity.Saved.SinnerIcon);

            var expectedOffense = expected.Saved.Skill.OffenseSkills.Single();
            SyncGeneratedImageFields(expectedOffense.ImageAttach, _entity.Saved.Skill.OffenseSkills.Single().ImageAttach);

            var expectedDefense = expected.Saved.Skill.DefenseSkills.Single();
            SyncGeneratedImageFields(expectedDefense.ImageAttach, _entity.Saved.Skill.DefenseSkills.Single().ImageAttach);

            var expectedCustom = expected.Saved.Skill.CustomEffects.Single();
            SyncGeneratedImageFields(expectedCustom.ImageAttach, _entity.Saved.Skill.CustomEffects.Single().ImageAttach);

            Assert.Equivalent(expected, _entity);
        }

        [Fact]
        public void ReverseMap_ProducesExpectedResponse()
        {
            var expected = new SaveInfoResponseDTO<SavedIDRequestDTO>
            {
                Id = _request.Id,
                PreviewImg = _entity.ImageAttach.Url,
                SaveInfo = new SavedIDRequestDTO
                {
                    Title = TitleValue,
                    HP = HPValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SplashArt = SplashArtUrl,
                    SplashArtTranslation = new SplashArtTranslationObj(),
                    SinnerIcon = SinnerIconUrl,
                    SkillDetails =
                    [
                        new RequestPassiveSkill { InputId = _passiveInputId, Index = 0, Type = SkillType.PassiveSkill },
                        new RequestOffenseSkill { InputId = _offenseInputId, Index = 1, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                        new RequestMentalEffect { InputId = _mentalInputId, Index = 2, Type = SkillType.MentalEffect, Effect = MentalEffectText },
                        new RequestDefenseSkill { InputId = _defenseInputId, Index = 3, Type = SkillType.DefenseSkill, SkillImage = DefenseSkillImageUrl },
                        new RequestCustomEffect { InputId = _customInputId, Index = 4, Type = SkillType.CustomEffect, CustomImg = CustomEffectImageUrl },
                    ],
                },
            };

            ((RequestOffenseSkill)expected.SaveInfo.SkillDetails[1]).SkillImageId =
                ((RequestOffenseSkill)_response.SaveInfo.SkillDetails[1]).SkillImageId;
            ((RequestDefenseSkill)expected.SaveInfo.SkillDetails[3]).SkillImageId =
                ((RequestDefenseSkill)_response.SaveInfo.SkillDetails[3]).SkillImageId;
            ((RequestCustomEffect)expected.SaveInfo.SkillDetails[4]).CustomImgId =
                ((RequestCustomEffect)_response.SaveInfo.SkillDetails[4]).CustomImgId;

            Assert.Equivalent(expected, _response);
        }
    }
}
