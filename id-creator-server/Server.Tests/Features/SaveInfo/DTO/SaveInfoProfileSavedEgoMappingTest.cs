using AutoMapper;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;

namespace Server.Tests.Features.SaveInfo.DTO
{
    public class SaveInfoProfileSavedEgoMappingTest
    {
        private const string PreviewImgUrl = "preview.png";
        private const string SplashArtUrl = "splash.png";
        private const string SinnerIconUrl = "sinner.png";
        private const string OffenseSkillImageUrl = "offense.png";
        private const string EgoLevelValue = "ZAYIN";
        private const double SanityCostValue = 45;
        private const double SinResistantWrathValue = 12.5;
        private const double SinCostWrathValue = 3;
        private const CardLayout CardLayoutValue = CardLayout.Vertical;
        private const int CardWidthValue = 1800;
        private const int CardHeightValue = 1200;

        private readonly IMapper _mapper;
        private readonly SavedInfoRequestDTO<SavedEgoRequestDTO> _request;
        private readonly SavedEGOInfo _entity;
        private readonly SaveInfoResponseDTO<SavedEgoRequestDTO> _response;

        private readonly Guid _offenseInputId = Guid.NewGuid();

        public SaveInfoProfileSavedEgoMappingTest()
        {
            _mapper = new MapperConfiguration(cfg => cfg.AddProfile<SaveInfoProfile>()).CreateMapper();

            _request = new SavedInfoRequestDTO<SavedEgoRequestDTO>
            {
                Id = Guid.NewGuid(),
                PreviewImg = PreviewImgUrl,
                SaveInfo = new SavedEgoRequestDTO
                {
                    SanityCost = SanityCostValue,
                    SplashArt = SplashArtUrl,
                    SplashArtTranslation = new SplashArtTranslationObj(),
                    SinResistant = new SavedEgoRequestDTO.SinResistantObj { Wrath = SinResistantWrathValue },
                    SinCost = new SavedEgoRequestDTO.SinCostObj { Wrath = SinCostWrathValue },
                    SinnerIcon = SinnerIconUrl,
                    EgoLevel = EgoLevelValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SkillDetails =
                    [
                        new RequestOffenseSkill { InputId = _offenseInputId, Index = 0, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                    ],
                },
            };

            _entity = _mapper.Map<SavedEGOInfo>(_request);
            _response = _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(_entity);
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
                new RequestPassiveSkill { InputId = Guid.NewGuid(), Index = 0, Type = SkillType.PassiveSkill },
                new RequestOffenseSkill { InputId = _offenseInputId, Index = 0, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                new RequestMentalEffect { InputId = Guid.NewGuid(), Index = 0, Type = SkillType.MentalEffect },
            };
            _request.SaveInfo.SkillDetails = order;

            var response = _mapper.Map<SaveInfoResponseDTO<SavedEgoRequestDTO>>(_mapper.Map<SavedEGOInfo>(_request));

            Assert.Equal(order.Select(s => s.InputId), response.SaveInfo.SkillDetails.Select(s => s.InputId));
            Assert.Equal([0, 1, 2], response.SaveInfo.SkillDetails.Select(s => s.Index));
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
        public void ForwardMap_LeavesEachImageAsAPlaceholderHoldingItsRequestUrl()
        {
            Assert.Equal(PreviewImgUrl, _entity.ImageAttach.SourceUrl);
            Assert.Equal(SplashArtUrl, _entity.Saved.SplashArt.SourceUrl);
            Assert.Equal(OffenseSkillImageUrl, _entity.Saved.Skill.OffenseSkills.Single().ImageAttach.SourceUrl);
        }

        [Fact]
        public void ForwardMap_ProducesExpectedEntity()
        {
            var expected = new SavedEGOInfo
            {
                Id = _request.Id,
                ImageAttach = new ImageObj { Id = _request.Id, SourceUrl = PreviewImgUrl },
                SavedEgoKey = _request.Id,
                Saved = new SavedEgo
                {
                    Id = _request.Id,
                    SanityCost = SanityCostValue,
                    SplashArt = new ImageObj { SourceUrl = SplashArtUrl },
                    SinResistantWrath = SinResistantWrathValue,
                    SinCostWrath = SinCostWrathValue,
                    SinnerIcon = new ImageObj { SourceUrl = SinnerIconUrl },
                    EgoLevel = EgoLevelValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SavedSkillId = _request.Id,
                    Skill = new SavedSkill
                    {
                        Id = _request.Id,
                        OffenseSkills =
                        [
                            new OffenseSkill
                            {
                                Id = _offenseInputId,
                                Index = 0,
                                SavedSkillId = _request.Id,
                                ImageAttach = new ImageObj { SourceUrl = OffenseSkillImageUrl },
                            },
                        ],
                    },
                },
            };

            SyncGeneratedImageFields(expected.ImageAttach, _entity.ImageAttach);
            SyncGeneratedImageFields(expected.Saved.SplashArt, _entity.Saved.SplashArt);
            SyncGeneratedImageFields(expected.Saved.SinnerIcon, _entity.Saved.SinnerIcon);

            var expectedOffense = expected.Saved.Skill.OffenseSkills.Single();
            SyncGeneratedImageFields(expectedOffense.ImageAttach, _entity.Saved.Skill.OffenseSkills.Single().ImageAttach);

            Assert.Equivalent(expected, _entity);
        }

        [Fact]
        public void ReverseMap_ProducesExpectedResponse()
        {
            var expected = new SaveInfoResponseDTO<SavedEgoRequestDTO>
            {
                Id = _request.Id,
                PreviewImg = _entity.ImageAttach.Url,
                SaveInfo = new SavedEgoRequestDTO
                {
                    SanityCost = SanityCostValue,
                    SplashArt = SplashArtUrl,
                    SplashArtTranslation = new SplashArtTranslationObj(),
                    SinResistant = new SavedEgoRequestDTO.SinResistantObj { Wrath = SinResistantWrathValue },
                    SinCost = new SavedEgoRequestDTO.SinCostObj { Wrath = SinCostWrathValue },
                    SinnerIcon = SinnerIconUrl,
                    EgoLevel = EgoLevelValue,
                    CardLayout = CardLayoutValue,
                    CardWidth = CardWidthValue,
                    CardHeight = CardHeightValue,
                    SkillDetails =
                    [
                        new RequestOffenseSkill { InputId = _offenseInputId, Index = 0, Type = SkillType.OffenseSkill, SkillImage = OffenseSkillImageUrl },
                    ],
                },
            };

            ((RequestOffenseSkill)expected.SaveInfo.SkillDetails[0]).SkillImageId =
                ((RequestOffenseSkill)_response.SaveInfo.SkillDetails[0]).SkillImageId;

            Assert.Equivalent(expected, _response);
        }
    }
}
