using FluentValidation;

namespace Server.Features.User.DTO
{
    public class UpdateUserProfileDTO
    {
        public string UserName { get; set; } = "";
        public Guid? UserIconId { get; set; }
    }
    public class UpdateUserProfileDTOValidator : AbstractValidator<UpdateUserProfileDTO>
    {
        public UpdateUserProfileDTOValidator()
        {
            RuleFor(u => u.UserName)
                .NotEmpty()
                .WithMessage("Username must not be empty")
                .MaximumLength(65)
                .WithMessage("Username must be between 1 and 65 characters long");
        }
    }
}