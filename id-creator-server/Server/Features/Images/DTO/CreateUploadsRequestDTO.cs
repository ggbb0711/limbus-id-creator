using FluentValidation;
using Server.Features.Images.Enum;

namespace Server.Features.Images.DTO
{
    public class UploadItemDTO
    {
        public ImagePurpose Purpose { get; set; }
        public long Size { get; set; }
        public string Sha256 { get; set; } = "";
    }

    public class CreateUploadsRequestDTO
    {
        public List<UploadItemDTO> Items { get; set; } = [];
    }

    public class CreateUploadsRequestDTOValidator : AbstractValidator<CreateUploadsRequestDTO>
    {
        public CreateUploadsRequestDTOValidator()
        {
            RuleFor(r => r.Items)
                .NotEmpty()
                .Must(items => items.Count <= ImageUploadRules.MaxItemsPerRequest)
                .WithMessage($"A save can upload at most {ImageUploadRules.MaxItemsPerRequest} images at once");

            RuleForEach(r => r.Items).ChildRules(item =>
            {
                item.RuleFor(i => i.Purpose).IsInEnum();
                item.RuleFor(i => i.Size)
                    .Must((i, size) => size > 0 && size <= ImageUploadRules.MaxBytes(i.Purpose))
                    .WithMessage(i => $"{i.Purpose} images must be between 1 byte and {ImageUploadRules.MaxBytes(i.Purpose) / 1024}KB");
                item.RuleFor(i => i.Sha256).Matches("^[0-9a-fA-F]{64}$")
                    .WithMessage("Sha256 must be a 64 character hex string");
            });
        }
    }
}
