'use client'
import React, { MouseEvent, ReactElement, useMemo } from "react";
import "./SkillEffect.css"
import { sanitizeCardHtml } from "utils/htmlUtils";
import { useStatusEffectPopup } from "features/cardCreator/contexts/StatusEffectPopupContext";
import { useStatusEffectData } from "features/cardCreator/contexts/StatusEffectContext";
import { staticImageHtml } from "utils/image/staticImageUrl";

export default function SkillEffect({effect}:{effect:string}):ReactElement{
    const { openFromElement } = useStatusEffectPopup()
    const { render } = useStatusEffectData()
    const html = useMemo(() => staticImageHtml(sanitizeCardHtml(render(effect))), [effect, render])

    function handleClick(e: MouseEvent<HTMLDivElement>) {
        if (openFromElement(e.target)) e.stopPropagation()
    }

    return(
        <div className="input skill-effect preview" onClick={handleClick} dangerouslySetInnerHTML={{ __html: html }}>
        </div>
    )
}
