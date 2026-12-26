using Server.Features.SaveInfo.Enum;
using FluentValidation;
using Server.Shared.Model;

namespace Server.Features.Post.DTO
{
    public class PostUpdateRequestDTO
    {
        public string Description { get; set; } = "";
        public List<PostCardUpdateDTO> Cards { get; set; } = [];
        public List<PostSlideUpdateDTO> Slides { get; set; } = [];
        public List<string> Tags { get; set; } = [];
    }

    public class PostSlideUpdateDTO
    {
        public Guid? CardId { get; set; }
        public Guid? SaveId { get; set; }
        public Guid? PageId { get; set; }
    }

    public class PostCardUpdateDTO
    {
        public Guid? CardId { get; set; }
        public Guid? SaveId { get; set; }
        public SaveType? Type { get; set; }
    }

    public class PostUpdateRequestDTOValidator : AbstractValidator<PostUpdateRequestDTO>
    {
        public const string CardSourceMessage = "Each image must keep an existing card or come from a cloud save";

        public PostUpdateRequestDTOValidator()
        {
            RuleFor(p => p.Cards)
                .Must(cards => cards.Count is >= 1 and <= PostRules.MaxSaves)
                .WithMessage(PostRules.SaveCountMessage);

            RuleFor(p => p.Cards)
                .Must(cards => cards.Where(c => c.CardId != null).GroupBy(c => c.CardId).All(g => g.Count() == 1))
                .WithMessage("Each image can only appear once");

            RuleForEach(p => p.Cards).ChildRules(card =>
            {
                card.RuleFor(c => c)
                    .Must(c => c.CardId != null
                        ? c.CardId != Guid.Empty && c.SaveId == null && c.Type == null
                        : c.SaveId != null && c.SaveId != Guid.Empty)
                    .WithMessage(CardSourceMessage);
                card.RuleFor(c => c.Type)
                    .NotNull()
                    .IsInEnum()
                    .When(c => c.CardId == null)
                    .WithMessage("Each image must be an Identity or an Ego");
            });

            RuleFor(p => p.Cards)
                .Must(cards => cards.Where(c => c.CardId == null).GroupBy(c => c.SaveId).All(g => g.Count() == 1))
                .WithMessage(PostRules.DuplicateSaveMessage);

            RuleFor(p => p.Slides)
                .Must(slides => slides.Count <= PostRules.MaxSlides)
                .WithMessage(PostRules.SlideCountMessage);

            RuleFor(p => p.Slides)
                .Must(slides => slides.Select(s => (s.CardId, s.SaveId, s.PageId)).Distinct().Count() == slides.Count)
                .WithMessage(PostRules.DuplicateSlideMessage);

            RuleFor(p => p)
                .Must(p => p.Slides.Count == 0
                    || (p.Slides.All(slide => p.Cards.Any(card => Shows(card, slide)))
                        && p.Cards.All(card => p.Slides.Any(slide => Shows(card, slide)))))
                .WithMessage(PostRules.SlideSaveMessage);

            RuleFor(p => p.Tags)
                .Must(tags => tags.Count < 22)
                .WithMessage("Post cannot have more than 22 tags");
        }

        private static bool Shows(PostCardUpdateDTO card, PostSlideUpdateDTO slide) => card.CardId != null
            ? slide.CardId == card.CardId && slide.SaveId == null
            : slide.CardId == null && slide.SaveId == card.SaveId && slide.PageId != null;
    }
}
