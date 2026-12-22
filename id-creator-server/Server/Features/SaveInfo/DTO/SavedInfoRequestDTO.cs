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
    }

    public interface ICardRequestDTO
    {
        string Title { get; set; }
        string Name { get; set; }
        string SinnerColor { get; set; }
        string SplashArt { get; set; }
        string SinnerIcon { get; set; }
        List<PageRequestDTO> Pages { get; set; }
        List<SkillRequestBase> SkillDetails { get; set; }
        Dictionary<string, Guid> ImageIds { get; set; }
    }

    public abstract class CardRequestValidator<T> : AbstractValidator<T> where T : ICardRequestDTO
    {
        protected CardRequestValidator()
        {
            RuleFor(s => s.Pages).Must(pages => pages.Count is >= 1 and <= PageRules.MaxPages)
                .WithMessage(PageRules.PageCountMessage);

            RuleFor(s => s.Pages).Must(pages => pages.Select(page => page.Id).Distinct().Count() == pages.Count)
                .WithMessage(PageRules.DuplicatePageIdMessage);

            RuleFor(s => s).Must(card => card.Pages.All(page => page.Skills.All(skill => card.SkillDetails.Any(s => s.InputId == skill.SkillId))))
                .WithMessage(PageRules.UnknownSkillMessage);

            RuleFor(s => s.Pages).Must(pages => pages.All(page => page.Skills.Select(skill => skill.SkillId).Distinct().Count() == page.Skills.Count))
                .WithMessage(PageRules.DuplicatePageSkillMessage);

            RuleForEach(s => s.Pages).ChildRules(page =>
            {
                page.RuleFor(p => p.Name).Must(name => !string.IsNullOrWhiteSpace(name) && name.Length <= PageRules.MaxNameLength)
                    .WithMessage(PageRules.NameMessage);
                page.RuleFor(p => p.Layout).IsInEnum()
                    .WithMessage(PageRules.LayoutMessage);
                page.RuleFor(p => p.SplashArtMode).IsInEnum()
                    .WithMessage(PageRules.SplashArtModeMessage);
                page.RuleFor(p => p.Width).InclusiveBetween(PageRules.MinWidth, PageRules.MaxWidth)
                    .WithMessage(PageRules.WidthMessage);
                page.RuleFor(p => p.Height).InclusiveBetween(PageRules.MinHeight, PageRules.MaxHeight)
                    .WithMessage(PageRules.HeightMessage);
            });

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