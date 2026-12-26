using FluentValidation;

namespace Server.Features.Post.DTO
{
    public class PostRequestDTO
    {
        public string Title { get; set; } = "";
        public string Description { get; set; } = "";
        public List<PostCardRequestDTO> Cards { get; set; } = [];
        public List<PostSlideRequestDTO> Slides { get; set; } = [];
        public List<string> Tags { get; set; } = [];
    }

    public class PostRequestDTOValidator : AbstractValidator<PostRequestDTO>
    {
        public PostRequestDTOValidator()
        {
            RuleFor(p => p.Title)
                .MaximumLength(199)
                .NotEmpty()
                .WithErrorCode("Title is required and must be < 200 characters long");

            RuleFor(p => p.Cards)
                .Must(cards => cards.Count is >= 1 and <= PostRules.MaxSaves)
                .WithMessage(PostRules.SaveCountMessage);

            RuleFor(p => p.Cards)
                .Must(cards => cards.Select(c => c.SaveId).Distinct().Count() == cards.Count)
                .WithMessage(PostRules.DuplicateSaveMessage);

            RuleForEach(p => p.Cards).ChildRules(card =>
            {
                card.RuleFor(c => c.SaveId).NotEmpty().WithMessage("Each image must come from a cloud save");
                card.RuleFor(c => c.Type).IsInEnum().WithMessage("Each image must be an Identity or an Ego");
            });

            RuleFor(p => p.Slides)
                .Must(slides => slides.Count <= PostRules.MaxSlides)
                .WithMessage(PostRules.SlideCountMessage);

            RuleFor(p => p.Slides)
                .Must(slides => slides.Select(s => (s.SaveId, s.PageId)).Distinct().Count() == slides.Count)
                .WithMessage(PostRules.DuplicateSlideMessage);

            RuleFor(p => p)
                .Must(p => p.Slides.Count == 0
                    || (p.Slides.All(slide => p.Cards.Any(card => card.SaveId == slide.SaveId))
                        && p.Cards.All(card => p.Slides.Any(slide => slide.SaveId == card.SaveId))))
                .WithMessage(PostRules.SlideSaveMessage);

            RuleFor(p => p.Tags)
                .Must(tags => tags.Count < 22)
                .WithMessage("Post cannot have more than 22 tags");
        }
    }
}
