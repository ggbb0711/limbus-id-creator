import { SkillDisplay } from "features/cardCreator/constants";
import React, { forwardRef } from "react";
import { IOffenseSkill } from "features/cardCreator/types/skills/offenseSkill/IOffenseSkill";
import { assetPaths } from "features/cardCreator/utils/card/assetPaths";
import ActiveSkillSection, { SkillFrame, skillImageAlt } from "../activeSkillSection/ActiveSkillSection";
import { staticImageUrl } from "utils/image/staticImageUrl";

const OffenseSinnerSkill = forwardRef<HTMLDivElement, { offenseSkill: IOffenseSkill, display?: SkillDisplay }>(({ offenseSkill, display }, ref) => {
    const { name, skillAffinity, skillImage, skillFrame } = offenseSkill
    return <ActiveSkillSection ref={ref} skill={offenseSkill} display={display} splash={
        <div className="skill-splash">
            <SkillFrame skillAffinity={skillAffinity} skillFrame={skillFrame} />
            <div className="splash-container" style={{ backgroundColor: `var(--${skillAffinity})` }}>
                {skillImage
                    ? <img className="skill-image" src={staticImageUrl(skillImage)} alt={skillImageAlt(name)} />
                    : skillAffinity !== "None" && <img className="placeholder-skill" src={staticImageUrl(assetPaths.affinityBig(skillAffinity))} alt="" />}
            </div>
        </div>
    } />
})
OffenseSinnerSkill.displayName = "OffenseSinnerSkill"
export default OffenseSinnerSkill
