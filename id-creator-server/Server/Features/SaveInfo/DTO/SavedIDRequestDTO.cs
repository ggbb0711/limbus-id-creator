using FluentValidation;
using Server.Features.SaveInfo.DTO.Skills;
using Server.Features.SaveInfo.Enum;

namespace Server.Features.SaveInfo.DTO
{
    public class SavedIDRequestDTO : ICardRequestDTO
    {
        public string Title { get; set; } = "";
        public string Name { get; set; } = "";
        public string SplashArt { get; set; } = "";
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
        public List<PageRequestDTO> Pages { get; set; } = [];
        public required List<SkillRequestBase> SkillDetails { get; set; }
        public Dictionary<string, Guid> ImageIds { get; set; } = [];
    }

    public class SavedIDRequestDTOValidator : CardRequestValidator<SavedIDRequestDTO>
    {
    }
}
