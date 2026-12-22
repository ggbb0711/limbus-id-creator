using Server.Features.Images.Enum;
using Server.Features.SaveInfo.DTO;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Tests.Features.SaveInfo
{
    public static class SaveTestData
    {
        public const string PreviewUrl = "https://cdn.test/preview.webp";
        public const string SplashUrl = "https://cdn.test/splash.webp";
        public const string IconUrl = "/Images/sinner-icon/Yi_Sang_Icon.webp";
        public const string SkillImageUrl = "https://cdn.test/skill.webp";
        public const string CustomImageUrl = "https://cdn.test/custom.webp";

        public static readonly IdentitySaveMapper IdMapper = new();
        public static readonly EgoSaveMapper EgoMapper = new();

        public static List<SkillRequestBase> Skills() =>
        [
            new RequestOffenseSkill
            {
                InputId = Guid.NewGuid(), Type = SkillType.OffenseSkill, Name = "Skill 1", SkillLabel = "SKILL 1", SkillEffect = "<p>hit</p>",
                SkillAffinity = "Gloom", DamageType = "Pierce", SkillFrame = "2", SkillLevel = 3, SkillAmt = 2, AtkWeight = 2, BasePower = 4,
                CoinNo = 3, CoinPow = 2, SkillImage = SkillImageUrl,
            },
            new RequestDefenseSkill
            {
                InputId = Guid.NewGuid(), Type = SkillType.DefenseSkill, Name = "Guard", DefenseType = "ClashableGuard", DamageType = "Blunt",
                SkillAffinity = "None", SkillFrame = "3", ShowDefenseIcon = false, SkillImage = "",
            },
            new RequestPassiveSkill
            {
                InputId = Guid.NewGuid(), Type = SkillType.PassiveSkill, Name = "Passive", Affinity = "Pride", Req = "Res", ReqNo = 3,
                ReqOwn = new PassiveSinCost { Wrath = 1 }, ReqRes = new PassiveSinCost { Envy = 2 },
            },
            new RequestCustomEffect
            {
                InputId = Guid.NewGuid(), Type = SkillType.CustomEffect, Name = "Bleed", Effect = "bleeds", EffectColor = "#f00",
                IsCoinType = true, CustomImg = CustomImageUrl,
            },
            new RequestMentalEffect { InputId = Guid.NewGuid(), Type = SkillType.MentalEffect, Name = "Panic", Effect = "calm" },
        ];

        public static SavedInfoRequestDTO<SavedIDRequestDTO> IdRequest(Guid? id = null, List<SkillRequestBase>? skills = null) => new()
        {
            Id = id ?? Guid.NewGuid(),
            Name = "My ID",
            PreviewImg = PreviewUrl,
            SaveInfo = new SavedIDRequestDTO
            {
                Title = "LCD",
                Name = "Ishmael",
                SinnerColor = "#fff",
                SplashArt = SplashUrl,
                SinnerIcon = IconUrl,
                SplashArtScale = 1.5,
                SplashArtTranslation = new SplashArtTranslationObj { X = 10, Y = 20 },
                HP = 150,
                MinSpeed = 3,
                MaxSpeed = 6,
                StaggerResist = "60%",
                DefenseLevel = 40,
                SlashResistant = 1,
                PierceResistant = 0.5,
                BluntResistant = 2,
                Rarity = "/Images/rarity/IDNumber3.webp",
                Traits = [new TraitTagDTO { Value = "LCD", Crossed = true }, new TraitTagDTO { Value = "Sea" }],
                CardLayout = CardLayout.Vertical,
                CardWidth = 2000,
                CardHeight = 1200,
                SkillDetails = skills ?? Skills(),
            },
        };

        public static SavedInfoRequestDTO<SavedEgoRequestDTO> EgoRequest(Guid? id = null) => new()
        {
            Id = id ?? Guid.NewGuid(),
            Name = "My EGO",
            PreviewImg = PreviewUrl,
            SaveInfo = new SavedEgoRequestDTO
            {
                Title = "Ego",
                Name = "Hook",
                SinnerColor = "#000",
                SplashArt = "",
                SinnerIcon = IconUrl,
                SplashArtScale = 1,
                SplashArtTranslation = new SplashArtTranslationObj(),
                SanityCost = 20,
                EgoLevel = "WAW",
                SinCost = new SavedEgoRequestDTO.SinCostObj { Envy = 4 },
                SinResistant = new SavedEgoRequestDTO.SinResistantObj { Wrath = 0.5, Lust = 2 },
                SkillDetails = [new RequestOffenseSkill { InputId = Guid.NewGuid(), Type = SkillType.OffenseSkill, Name = "Awakening" }],
            },
        };

        public static Save StoredSave(Save save, Guid userId)
        {
            save.UserId = userId;
            var card = save.Card!;
            foreach (var slot in card.ImagesOf().ToList())
                slot.Assign(new ImageObj { Id = Guid.NewGuid(), Status = ImageStatus.Stored, SourceUrl = slot.Image.SourceUrl });
            return save;
        }
    }
}
