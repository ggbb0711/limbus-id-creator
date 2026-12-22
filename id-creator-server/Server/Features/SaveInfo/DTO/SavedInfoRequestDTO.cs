using System.ComponentModel.DataAnnotations;
using FluentValidation;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.DTO
{
    public class SavedInfoRequestDTO<TSaveInfo>
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public DateTime? ExpectedSaveTime { get; set; }
        [Required(ErrorMessage = "SaveInfo is required.")]
        public required TSaveInfo SaveInfo { get; set; }
        public string PreviewImg { get; set; } = "";
    }

    public interface ICardRequestDTO
    {
        string Title { get; set; }
        string Name { get; set; }
        string SinnerColor { get; set; }
        string SplashArt { get; set; }
        string SinnerIcon { get; set; }
        double SplashArtScale { get; set; }
        SplashArtTranslationObj SplashArtTranslation { get; set; }
        CardLayout CardLayout { get; set; }
        int CardWidth { get; set; }
        int CardHeight { get; set; }
        List<SkillRequestBase> SkillDetails { get; set; }
        Dictionary<string, Guid> ImageIds { get; set; }
    }

    public abstract class CardRequestValidator<T> : AbstractValidator<T> where T : ICardRequestDTO
    {
        protected CardRequestValidator()
        {
            RuleFor(s => s.CardLayout).IsInEnum()
                .WithMessage(PageRules.LayoutMessage);

            RuleFor(s => s.CardWidth).InclusiveBetween(PageRules.MinWidth, PageRules.MaxWidth)
                .WithMessage(PageRules.WidthMessage);

            RuleFor(s => s.CardHeight).InclusiveBetween(PageRules.MinHeight, PageRules.MaxHeight)
                .WithMessage(PageRules.HeightMessage);

            RuleFor(s => s.SkillDetails).Must(skills => skills.Count <= SaveRules.MaxSkills)
                .WithMessage(SaveRules.TooManySkillsMessage);

            RuleFor(s => s.SkillDetails).Must(skills => skills.Select(skill => skill.InputId).Distinct().Count() == skills.Count)
                .WithMessage(SaveRules.DuplicateInputIdMessage);

            RuleFor(s => s.SkillDetails).Must(skills => skills.All(skill => skill.SkillName().Length <= SaveRules.MaxSkillNameLength))
                .WithMessage(SaveRules.SkillNameMessage);

            RuleFor(s => s.SkillDetails).Must(skills => skills.All(skill => SaveRules.EffectLength(skill.EffectText()) <= SaveRules.MaxEffectLength))
                .WithMessage(SaveRules.EffectLengthMessage);
        }
    }

    public class SplashArtTranslationObj
    {
        public double X { get; set; }
        public double Y { get; set; }
    }
}