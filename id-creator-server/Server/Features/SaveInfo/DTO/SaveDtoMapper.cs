using Server.Features.Post;
using System.Text.RegularExpressions;
using Server.Features.Images;
using Server.Features.SaveInfo.Data;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;
using Server.Shared.Model;
using Server.Shared.Model.Interface;

namespace Server.Features.SaveInfo.DTO
{
    public interface ISaveDtoMapper<TDto>
    {
        SaveType Type { get; }
        Save ToSave(SavedInfoRequestDTO<TDto> request);
        SaveInfoResponseDTO<TDto> ToResponse(Save save);
    }

    public abstract class SaveDtoMapper<TDto> : ISaveDtoMapper<TDto> where TDto : class, ICardRequestDTO
    {
        public abstract SaveType Type { get; }
        protected abstract string StatsOf(TDto dto);
        protected abstract TDto FromStats(string stats);

        public Save ToSave(SavedInfoRequestDTO<TDto> request)
        {
            var dto = request.SaveInfo;
            var card = new SaveCard
            {
                SaveId = request.Id,
                Title = dto.Title,
                Name = dto.Name,
                SinnerColor = dto.SinnerColor,
                SplashArt = Image(dto.SplashArt),
                SinnerIcon = Image(dto.SinnerIcon),
                Stats = StatsOf(dto),
            };
            card.Skills = [.. dto.SkillDetails.Select(skill => ToSkill(request.Id, skill))];
            var skillIds = card.Skills.Select(skill => skill.Id).ToList();
            card.Pages = [.. dto.Pages.Select((page, position) => ToPage(request.Id, page, position, skillIds))];
            return new Save { Id = request.Id, Type = Type, Name = request.Name, Card = card };
        }

        public SaveInfoResponseDTO<TDto> ToResponse(Save save)
        {
            var pages = save.Card?.Pages.OrderBy(p => p.Position).ToList() ?? [];
            var page = pages.FirstOrDefault();
            var response = new SaveInfoResponseDTO<TDto>
            {
                Id = save.Id,
                Name = save.Name,
                SaveTime = save.SaveTime,
                PreviewImg = page?.Preview?.Url ?? "",
                ShareCode = save.ShareCode,
                ShareSlug = save.ShareCode == null ? null : PostRules.Slug(save.Name),
            };
            if (save.Card == null || page == null) return response;

            var order = page.Skills.ToDictionary(s => s.SkillId, s => s.Position);
            var skills = save.Card.Skills
                .OrderBy(skill => order.TryGetValue(skill.Id, out var position) ? position : int.MaxValue)
                .Select(ToSkillRequest)
                .ToList();
            var dto = FromStats(save.Card.Stats);
            dto.Title = save.Card.Title;
            dto.Name = save.Card.Name;
            dto.SinnerColor = save.Card.SinnerColor;
            dto.SplashArt = UrlOf(save.Card.SplashArt);
            dto.SinnerIcon = UrlOf(save.Card.SinnerIcon);
            dto.Pages = [.. pages.Select(ToPageRequest)];
            dto.SkillDetails = skills;
            dto.ImageIds = ImageIdsOf(save.Card);
            response.SaveInfo = dto;
            return response;
        }

        protected static ImageObj? Image(string url) =>
            string.IsNullOrEmpty(url) ? null : new ImageObj { Id = Guid.NewGuid(), SourceUrl = url };

        protected static string UrlOf(ImageObj? image) => image?.Url ?? "";

        protected static TEnum Parse<TEnum>(string value, TEnum fallback) where TEnum : struct, System.Enum =>
            System.Enum.GetNames<TEnum>().Contains(value) ? System.Enum.Parse<TEnum>(value) : fallback;

        protected static SinValues ToSinValues(double wrath, double lust, double sloth, double gluttony, double gloom, double pride, double envy) =>
            new() { Wrath = wrath, Lust = lust, Sloth = sloth, Gluttony = gluttony, Gloom = gloom, Pride = pride, Envy = envy };

        private static SavePage ToPage(Guid saveId, PageRequestDTO dto, int position, List<Guid> skillIds)
        {
            var page = new SavePage
            {
                SaveId = saveId,
                Id = dto.Id == Guid.Empty ? Guid.NewGuid() : dto.Id,
                Name = dto.Name,
                Position = position,
                Preview = Image(dto.PreviewImg),
                Layout = dto.Layout,
                Width = dto.Width,
                Height = dto.Height,
                SplashArtMode = dto.SplashArtMode,
                SplashArtScale = dto.SplashArtScale,
                SplashArtX = dto.SplashArtTranslation.X,
                SplashArtY = dto.SplashArtTranslation.Y,
                HideStats = dto.HideStats,
                HideSinCost = dto.HideSinCost,
                HideSinResistance = dto.HideSinResistance,
                IsPreview = dto.IsPreview,
            };
            var listed = dto.Skills.Where(skill => skillIds.Contains(skill.SkillId)).DistinctBy(skill => skill.SkillId).ToList();
            var unlisted = skillIds.Where(id => listed.All(skill => skill.SkillId != id)).Select(id => new PageSkillRequestDTO { SkillId = id, Hidden = true });
            page.Skills = [.. listed.Concat(unlisted).Select((skill, index) => new PageSkill
            {
                SaveId = saveId,
                PageId = page.Id,
                SkillId = skill.SkillId,
                Position = index,
                IsHidden = skill.Hidden,
                IsShortened = skill.Shortened,
            })];
            return page;
        }

        private static PageRequestDTO ToPageRequest(SavePage page) => new()
        {
            Id = page.Id,
            Name = page.Name,
            Layout = page.Layout,
            Width = page.Width,
            Height = page.Height,
            SplashArtMode = page.SplashArtMode,
            SplashArtScale = page.SplashArtScale,
            SplashArtTranslation = new SplashArtTranslationObj { X = page.SplashArtX, Y = page.SplashArtY },
            HideStats = page.HideStats,
            HideSinCost = page.HideSinCost,
            HideSinResistance = page.HideSinResistance,
            IsPreview = page.IsPreview,
            PreviewImg = UrlOf(page.Preview),
            Skills = [.. page.Skills.OrderBy(s => s.Position).Select(s => new PageSkillRequestDTO { SkillId = s.SkillId, Hidden = s.IsHidden, Shortened = s.IsShortened })],
        };

        private static readonly string[] FrameValues = ["1", "2", "3"];

        private static SkillFrame ToFrame(string frame) =>
            Array.IndexOf(FrameValues, frame) is var index and >= 0 ? (SkillFrame)index : SkillFrame.One;

        private static string FromFrame(SkillFrame frame) => FrameValues[(int)frame];

        private static Skill ToSkill(Guid saveId, SkillRequestBase request)
        {
            var skill = new Skill { SaveId = saveId, Id = request.InputId, Type = request.Type, Name = request.SkillName() };
            switch (request)
            {
                case RequestOffenseSkill offense:
                    skill.Image = Image(offense.SkillImage);
                    skill.Data = SaveJson.Write(FillActive(new OffenseSkillData
                    {
                        SkillLevel = offense.SkillLevel,
                        SkillAmt = offense.SkillAmt,
                        AtkWeight = offense.AtkWeight,
                        DamageType = Parse(offense.DamageType, DamageType.Slash),
                    }, offense));
                    break;
                case RequestDefenseSkill defense:
                    skill.Image = Image(defense.SkillImage);
                    skill.Data = SaveJson.Write(FillActive(new DefenseSkillData
                    {
                        SkillLevel = defense.SkillLevel,
                        SkillAmt = defense.SkillAmt,
                        AtkWeight = defense.AtkWeight,
                        DamageType = Parse(defense.DamageType, DamageType.Slash),
                        DefenseType = Parse(defense.DefenseType, DefenseType.Block),
                        ShowDefenseIcon = defense.ShowDefenseIcon,
                    }, defense));
                    break;
                case RequestPassiveSkill passive:
                    skill.Data = SaveJson.Write(new PassiveSkillData
                    {
                        SkillLabel = passive.SkillLabel,
                        SkillEffect = passive.SkillEffect,
                        Affinity = Parse(passive.Affinity, SinAffinity.Wrath),
                        Req = Parse(passive.Req, PassiveRequirement.Own),
                        ReqNo = passive.ReqNo,
                        ReqOwn = ToSinValues(passive.ReqOwn),
                        ReqRes = ToSinValues(passive.ReqRes),
                    });
                    break;
                case RequestCustomEffect custom:
                    skill.Image = Image(custom.CustomImg);
                    skill.Data = SaveJson.Write(new CustomEffectData { Effect = custom.Effect, EffectColor = custom.EffectColor, IsCoinType = custom.IsCoinType });
                    break;
                case RequestMentalEffect mental:
                    skill.Data = SaveJson.Write(new MentalEffectData { Effect = mental.Effect });
                    break;
            }
            return skill;
        }

        private static T FillActive<T>(T data, ActiveSkillRequestBase request) where T : ActiveSkillData
        {
            data.SkillLabel = request.SkillLabel;
            data.SkillEffect = request.SkillEffect;
            data.SkillAffinity = Parse(request.SkillAffinity, SinAffinity.Wrath);
            data.SkillFrame = ToFrame(request.SkillFrame);
            data.BasePower = request.BasePower;
            data.CoinNo = request.CoinNo;
            data.CoinPow = request.CoinPow;
            return data;
        }

        private static T CopyActive<T>(T request, ActiveSkillData data, Skill skill) where T : ActiveSkillRequestBase
        {
            request.InputId = skill.Id;
            request.Type = skill.Type;
            request.Name = skill.Name;
            request.SkillImage = UrlOf(skill.Image);
            request.SkillLabel = data.SkillLabel;
            request.SkillEffect = data.SkillEffect;
            request.SkillAffinity = data.SkillAffinity.ToString();
            request.SkillFrame = FromFrame(data.SkillFrame);
            request.BasePower = data.BasePower;
            request.CoinNo = data.CoinNo;
            request.CoinPow = data.CoinPow;
            return request;
        }

        private static SinValues ToSinValues(PassiveSinCost cost) =>
            ToSinValues(cost.Wrath, cost.Lust, cost.Sloth, cost.Gluttony, cost.Gloom, cost.Pride, cost.Envy);

        private static PassiveSinCost ToSinCost(SinValues values) => new()
        {
            Wrath = (int)values.Wrath,
            Lust = (int)values.Lust,
            Sloth = (int)values.Sloth,
            Gluttony = (int)values.Gluttony,
            Gloom = (int)values.Gloom,
            Pride = (int)values.Pride,
            Envy = (int)values.Envy,
        };

        private static SkillRequestBase ToSkillRequest(Skill skill)
        {
            switch (skill.Type)
            {
                case SkillType.OffenseSkill:
                    {
                        var data = SaveJson.Read<OffenseSkillData>(skill.Data);
                        var request = CopyActive(new RequestOffenseSkill(), data, skill);
                        request.SkillLevel = data.SkillLevel;
                        request.SkillAmt = data.SkillAmt;
                        request.AtkWeight = data.AtkWeight;
                        request.DamageType = data.DamageType.ToString();
                        return request;
                    }
                case SkillType.DefenseSkill:
                    {
                        var data = SaveJson.Read<DefenseSkillData>(skill.Data);
                        var request = CopyActive(new RequestDefenseSkill(), data, skill);
                        request.SkillLevel = data.SkillLevel;
                        request.SkillAmt = data.SkillAmt;
                        request.AtkWeight = data.AtkWeight;
                        request.DamageType = data.DamageType.ToString();
                        request.DefenseType = data.DefenseType.ToString();
                        request.ShowDefenseIcon = data.ShowDefenseIcon;
                        return request;
                    }
                case SkillType.PassiveSkill:
                    {
                        var data = SaveJson.Read<PassiveSkillData>(skill.Data);
                        return new RequestPassiveSkill
                        {
                            InputId = skill.Id,
                            Type = skill.Type,
                            Name = skill.Name,
                            SkillLabel = data.SkillLabel,
                            SkillEffect = data.SkillEffect,
                            Affinity = data.Affinity.ToString(),
                            Req = data.Req.ToString(),
                            ReqNo = data.ReqNo,
                            ReqOwn = ToSinCost(data.ReqOwn),
                            ReqRes = ToSinCost(data.ReqRes),
                        };
                    }
                case SkillType.CustomEffect:
                    {
                        var data = SaveJson.Read<CustomEffectData>(skill.Data);
                        return new RequestCustomEffect
                        {
                            InputId = skill.Id,
                            Type = skill.Type,
                            Name = skill.Name,
                            CustomImg = UrlOf(skill.Image),
                            Effect = data.Effect,
                            EffectColor = data.EffectColor,
                            IsCoinType = data.IsCoinType,
                        };
                    }
                default:
                    {
                        var data = SaveJson.Read<MentalEffectData>(skill.Data);
                        return new RequestMentalEffect { InputId = skill.Id, Type = skill.Type, Name = skill.Name, Effect = data.Effect };
                    }
            }
        }

        private static Dictionary<string, Guid> ImageIdsOf(SaveCard card) =>
            card.ImagesOf()
                .Select(slot => slot.Image)
                .Where(image => image.StorageKey != null || FileHelper.IsHttpUrl(image.SourceUrl ?? ""))
                .DistinctBy(image => image.Url)
                .ToDictionary(image => image.Url, image => image.Id);
    }

    public class IdentitySaveMapper : SaveDtoMapper<SavedIDRequestDTO>
    {
        public const string RarityPathFormat = "/Images/rarity/IDNumber{0}.webp";
        private static readonly Regex RarityPath = new(@"IDNumber(\d)", RegexOptions.Compiled);

        public override SaveType Type => SaveType.Identity;

        public static Rarity ToRarity(string path) =>
            RarityPath.Match(path) is { Success: true } match && int.Parse(match.Groups[1].Value) is var rank and >= 1 and <= 3
                ? (Rarity)(rank - 1)
                : Rarity.One;

        public static string FromRarity(Rarity rarity) => string.Format(RarityPathFormat, (int)rarity + 1);

        protected override string StatsOf(SavedIDRequestDTO dto) => SaveJson.Write(new IdentityStats
        {
            HP = dto.HP,
            MinSpeed = dto.MinSpeed,
            MaxSpeed = dto.MaxSpeed,
            DefenseLevel = dto.DefenseLevel,
            StaggerResist = dto.StaggerResist,
            SlashResistant = dto.SlashResistant,
            PierceResistant = dto.PierceResistant,
            BluntResistant = dto.BluntResistant,
            Rarity = ToRarity(dto.Rarity),
            Traits = [.. dto.Traits.Select(t => new Trait { Value = t.Value, Crossed = t.Crossed })],
        });

        protected override SavedIDRequestDTO FromStats(string json)
        {
            var stats = SaveJson.Read<IdentityStats>(json);
            return new SavedIDRequestDTO
            {
                SkillDetails = [],
                HP = stats.HP,
                MinSpeed = stats.MinSpeed,
                MaxSpeed = stats.MaxSpeed,
                DefenseLevel = stats.DefenseLevel,
                StaggerResist = stats.StaggerResist,
                SlashResistant = stats.SlashResistant,
                PierceResistant = stats.PierceResistant,
                BluntResistant = stats.BluntResistant,
                Rarity = FromRarity(stats.Rarity),
                Traits = [.. stats.Traits.Select(t => new TraitTagDTO { Value = t.Value, Crossed = t.Crossed })],
            };
        }
    }

    public class EgoSaveMapper : SaveDtoMapper<SavedEgoRequestDTO>
    {
        public override SaveType Type => SaveType.Ego;

        protected override string StatsOf(SavedEgoRequestDTO dto) => SaveJson.Write(new EgoStats
        {
            SanityCost = dto.SanityCost,
            EgoLevel = Parse(dto.EgoLevel, EgoLevel.ZAYIN),
            SinCost = ToSinValues(dto.SinCost.Wrath, dto.SinCost.Lust, dto.SinCost.Sloth, dto.SinCost.Gluttony, dto.SinCost.Gloom, dto.SinCost.Pride, dto.SinCost.Envy),
            SinResistant = ToSinValues(dto.SinResistant.Wrath, dto.SinResistant.Lust, dto.SinResistant.Sloth, dto.SinResistant.Gluttony, dto.SinResistant.Gloom, dto.SinResistant.Pride, dto.SinResistant.Envy),
        });

        protected override SavedEgoRequestDTO FromStats(string json)
        {
            var stats = SaveJson.Read<EgoStats>(json);
            var cost = stats.SinCost;
            var resistant = stats.SinResistant;
            return new SavedEgoRequestDTO
            {
                SkillDetails = [],
                SanityCost = stats.SanityCost,
                EgoLevel = stats.EgoLevel.ToString(),
                SinCost = new SavedEgoRequestDTO.SinCostObj
                {
                    Wrath = cost.Wrath,
                    Lust = cost.Lust,
                    Sloth = cost.Sloth,
                    Gluttony = cost.Gluttony,
                    Gloom = cost.Gloom,
                    Pride = cost.Pride,
                    Envy = cost.Envy,
                },
                SinResistant = new SavedEgoRequestDTO.SinResistantObj
                {
                    Wrath = resistant.Wrath,
                    Lust = resistant.Lust,
                    Sloth = resistant.Sloth,
                    Gluttony = resistant.Gluttony,
                    Gloom = resistant.Gloom,
                    Pride = resistant.Pride,
                    Envy = resistant.Envy,
                },
            };
        }
    }
}
