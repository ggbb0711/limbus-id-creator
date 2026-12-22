import { SkillDisplay } from "features/cardCreator/constants";
import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect";
import React, { forwardRef } from "react";
import "../SinnerSkill.css"
import "./CustomSinnerEffect.css"
import SkillEffect from "../../components/skillEffect/SkillEffect";
import { staticImageUrl } from "utils/image/staticImageUrl";

const CustomSinnerEffect = forwardRef<HTMLDivElement, { customEffect: ICustomEffect, display?: SkillDisplay }>(({ customEffect, display = "Full" }, ref) => {
    const {
        name,
        customImg,
        effectColor,
        effect,
    } = customEffect;

    return (
        <div ref={ref} className={`skill-section-container custom-effect-container ${display !== "Full" ? "short-skill" : ""}`}>
            <div className="skill-section">
                <div>
                    <div style={{ color: effectColor }} className="cutom-effect-header">
                        {customImg && <img className={`custom-img`} src={staticImageUrl(customImg)} alt="" />}
                        <p className="custom-effect-title">{name}</p>
                    </div>
                    {display === "Full" && <div>
                        <SkillEffect effect={effect} />
                    </div>}
                </div>

            </div>
        </div>
    );
});
CustomSinnerEffect.displayName = "CustomSinnerEffect";
export default CustomSinnerEffect;