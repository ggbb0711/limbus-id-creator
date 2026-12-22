import { SkillDisplay } from "features/cardCreator/constants";
import { IMentalEffect } from "features/cardCreator/types/skills/mentalEffect/IMentalEffect";
import React, { forwardRef } from "react";
import "../SinnerSkill.css"
import "./MentalSinnerEffect.css"
import SkillEffect from "../../components/skillEffect/SkillEffect";
import SkillTitle from "../../components/skillTitle/SkillTitle";
import { staticImageUrl } from "utils/image/staticImageUrl";

const MentalSinnerEffect = forwardRef<HTMLDivElement, { mentalEffect: IMentalEffect, display?: SkillDisplay }>(({ mentalEffect, display = "Full" }, ref) => {
    const { name, effect } = mentalEffect;

    if (display !== "Full") return (
        <div className="skill-section-container short-skill" ref={ref}>
            <p className="skill-label">SANITY</p>
            <div className="mental-skill-header">
                <SkillTitle skillAffinity="None" skillTitle={name} />
            </div>
        </div>
    );

    return (
        <div className="skill-section-container" ref={ref}>
            <p className="skill-label">SANITY</p>
            <div className="skill-section">
                <div>
                    <img className="sanity-img" src={staticImageUrl("/Images/Sanity.webp")} alt="Sanity" />
                </div>
                <div>
                    <div className="mental-skill-header">
                        <SkillTitle skillAffinity="None" skillTitle={name} />
                    </div>
                    <div>
                        <SkillEffect effect={effect} />
                    </div>
                </div>
            </div>
        </div>
    );
});
MentalSinnerEffect.displayName = "MentalSinnerEffect";
export default MentalSinnerEffect;