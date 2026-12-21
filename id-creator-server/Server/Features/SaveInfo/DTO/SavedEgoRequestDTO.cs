

using FluentValidation;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.DTO
{
    public class SavedEgoRequestDTO
    {
        public string Title { get; set; } ="";
        public string Name { get; set; } = "";
        public double SanityCost { get; set; }
        public string SplashArt { get; set; } = "";
        public double SplashArtScale { get; set; }
        public required SplashArtTranslationObj SplashArtTranslation { get; set; }
        public required SinResistantObj SinResistant { get; set; }
        public required SinCostObj SinCost { get; set; }
        public string SinnerColor { get; set; } = "";
        public string SinnerIcon { get; set; } = "";
        public string EgoLevel { get; set; } = "";
        public CardLayout CardLayout { get; set; } = CardLayout.Horizontal;
        public int CardWidth { get; set; } = 1440;
        public int CardHeight { get; set; } = 1000;
        public required List<SkillRequestBase> SkillDetails { get; set; }
        public Dictionary<string, Guid> ImageIds { get; set; } = [];

        public class SinResistantObj
        {
            public double Wrath { get; set; }
            public double Lust { get; set; }
            public double Sloth { get; set; }
            public double Gluttony { get; set; }
            public double Gloom { get; set; }
            public double Pride { get; set; }
            public double Envy { get; set; }
        }

        public class SinCostObj
        {
            public double Wrath { get; set; }
            public double Lust { get; set; }
            public double Sloth { get; set; }
            public double Gluttony { get; set; }
            public double Gloom { get; set; }
            public double Pride { get; set; }
            public double Envy { get; set; }
        }
    }
    public class SavedEgoRequestDTODTOValidator : AbstractValidator<SavedEgoRequestDTO>
    {
        public SavedEgoRequestDTODTOValidator()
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