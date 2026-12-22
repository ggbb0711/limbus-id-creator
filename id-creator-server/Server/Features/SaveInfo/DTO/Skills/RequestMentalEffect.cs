namespace Server.Features.SaveInfo.DTO.Skills
{
    public class RequestMentalEffect : SkillRequestBase
    {
        public string Name { get; set; } = SaveRules.DefaultMentalEffectName;
        public string Effect { get; set; } = "";

        public override string SkillName() => Name;
        public override string EffectText() => Effect;
    }
}