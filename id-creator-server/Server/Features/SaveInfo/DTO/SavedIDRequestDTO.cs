using FluentValidation;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.DTO
{
    public class SavedIDRequestDTO
    {
        public string Title { get; set; } = "";
        public string Name { get; set; } = "";
        public string SplashArt { get; set; } = "";
        public double SplashArtScale { get; set; }
        public required SplashArtTranslationObj SplashArtTranslation { get; set; }
        public double HP { get; set; }
        public double MinSpeed { get; set; }
        public double MaxSpeed { get; set; }
        public string StaggerResist { get; set; } = "";
        public double DefenseLevel { get; set; }
        public string SinnerColor { get; set; } = "";
        public string SinnerIcon { get; set; } = "";
        public double SlashResistant { get; set; }
        public double PierceResistant { get; set; }
        public double BluntResistant { get; set; }
        public string Rarity { get; set; } = "";
        public List<TraitTagDTO> Traits { get; set; } = [];
        public CardLayout CardLayout { get; set; } = CardLayout.Horizontal;
        public int CardWidth { get; set; } = 1440;
        public int CardHeight { get; set; } = 1000;
        public required List<SkillRequestBase> SkillDetails { get; set; }
        public Dictionary<string, Guid> ImageIds { get; set; } = [];
    }

    public class SavedIDRequestDTOValidator : AbstractValidator<SavedIDRequestDTO>
    {
        public SavedIDRequestDTOValidator()
        {

            RuleFor(s => s.CardLayout).IsInEnum()
                .WithMessage(CardStyleRules.LayoutMessage);

            RuleFor(s => s.CardWidth).InclusiveBetween(CardStyleRules.MinWidth, CardStyleRules.MaxWidth)
                .WithMessage(CardStyleRules.WidthMessage);

            RuleFor(s => s.CardHeight).InclusiveBetween(CardStyleRules.MinHeight, CardStyleRules.MaxHeight)
                .WithMessage(CardStyleRules.HeightMessage);

            RuleFor(s => s.SkillDetails).Must(SkillRules.HaveUniqueInputIds)
                .WithMessage(SkillRules.DuplicateInputIdMessage);
        }
    }
}