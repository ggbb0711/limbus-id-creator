import React, { ReactElement, useState } from "react";
import ResetIcon from "assets/icons/ResetIcon";
import { SPLASH_ART_SCALE } from "features/cardCreator/constants";
import { ISplashArtTranslation } from "features/cardCreator/types/ICardInfoBase";
import { createPage } from "features/cardCreator/types/ICardPage";
import { SplashTransform } from "./SinnerSplashArtRepositionInput";

interface TransformFieldProps {
    id: string
    label: string
    accessibleName: string
    value: number
    format: (value: number) => string
    onCommit: (value: number) => void
}

function TransformField({ id, label, accessibleName, value, format, onCommit }: TransformFieldProps): ReactElement {
    const [draft, setDraft] = useState<string | null>(null)

    function change(text: string) {
        setDraft(text)
        const parsed = Number(text)
        if (text.trim() !== "" && Number.isFinite(parsed)) onCommit(parsed)
    }

    return <div className="input-container splash-art-transform-field">
        <label className="input-label" htmlFor={id}>{label}</label>
        <input type="text" inputMode="decimal" id={id} aria-label={accessibleName} className="input stat-page-input-border"
            value={draft ?? format(value)} onChange={event => change(event.target.value)} onBlur={() => setDraft(null)}/>
    </div>
}

const formatPosition = (value: number) => String(Math.round(value))
const formatScale = (value: number) => String(Number(value.toFixed(2)))
const clampScale = (value: number) => Math.min(SPLASH_ART_SCALE.max, Math.max(SPLASH_ART_SCALE.min, value))

export default function SplashArtTransformFields({ scale, translation, onChange }: {
    scale: number
    translation: ISplashArtTranslation
    onChange: (value: SplashTransform) => void
}): ReactElement {
    const moveTo = (next: Partial<ISplashArtTranslation>) => onChange({ scale, translation: { ...translation, ...next } })

    function reset() {
        const { splashArtScale, splashArtTranslation } = createPage([])
        onChange({ scale: splashArtScale, translation: splashArtTranslation })
    }

    return <div className="splash-art-transform-fields">
        <TransformField id="splash-art-x" label="X (px)" accessibleName="Splash art X" value={translation.x} format={formatPosition} onCommit={x => moveTo({ x })}/>
        <TransformField id="splash-art-y" label="Y (px)" accessibleName="Splash art Y" value={translation.y} format={formatPosition} onCommit={y => moveTo({ y })}/>
        <TransformField id="splash-art-scale" label="Scale" accessibleName="Splash art scale" value={scale} format={formatScale}
            onCommit={value => onChange({ scale: clampScale(value), translation })}/>
        <button type="button" className="main-button splash-art-transform-reset" onClick={reset}>
            <p className="center-element"><ResetIcon/> Reset splash art position and scale</p>
        </button>
    </div>
}
