using FluentValidation;

namespace Server.Features.SaveInfo.DTO
{
    public class RenameSaveRequestDTO
    {
        public string Name { get; set; } = "";
    }

    public class RenameSaveRequestDTOValidator : AbstractValidator<RenameSaveRequestDTO>
    {
        public RenameSaveRequestDTOValidator()
        {
            RuleFor(r => (r.Name ?? "").Trim())
                .NotEmpty()
                .WithMessage("Save name must not be empty")
                .MaximumLength(SaveRules.MaxSaveNameLength)
                .WithMessage($"Save name must be between 1 and {SaveRules.MaxSaveNameLength} characters long")
                .OverridePropertyName(nameof(RenameSaveRequestDTO.Name));
        }
    }
}
