import { ReactElement } from "react";
import { SkillDetail } from "features/cardCreator/types/SkillDetail";
import { SkillDisplay } from "features/cardCreator/constants";
import { getSkillView } from "features/cardCreator/skills/SkillRegistry";

export default function SkillCardSection({skill,display="Full"}:{skill:SkillDetail,display?:SkillDisplay}):ReactElement{
    return getSkillView(skill.type).renderCard(skill,display)
}
