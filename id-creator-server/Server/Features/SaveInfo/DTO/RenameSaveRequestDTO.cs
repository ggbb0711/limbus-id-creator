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
                .MaximumLength(65)
                .WithMessage("Save name must be between 1 and 65 characters long")
                .OverridePropertyName(nameof(RenameSaveRequestDTO.Name));
        }
    }
}
