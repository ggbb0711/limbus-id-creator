import React, { ReactElement } from "react";
import "../InputPage.css"
import "./InputStatPage.css"
import AccordionSection from "components/ui/accordionSection/AccordionSection";
import CardStylingSection from "./cardStylingSection/CardStylingSection";
import { SPLASH_ART_MODES } from "features/cardCreator/constants";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { useCardActions, useOpenPage } from "features/cardCreator/hooks/useCardInfo";
import { PageSetting } from "features/cardCreator/types/ICardPage";
import { useAppDispatch } from "stores/AppStore";

type HideSetting = Extract<PageSetting, "hideStats" | "hideSinCost" | "hideSinResistance">

const HIDE_OPTIONS: Record<string, { setting: HideSetting, label: string }[]> = {
    id: [{ setting: "hideStats", label: "Hide stats" }],
    ego: [{ setting: "hideSinCost", label: "Hide sin cost" }, { setting: "hideSinResistance", label: "Hide sin resistance" }],
}

export default function PageConfigPage(): ReactElement {
    const dispatch = useAppDispatch()
    const editor = useCardEditor()
    const { setAllShortened } = useCardActions()
    const [page, updatePage] = useOpenPage()

    return <div className="input-page input-stat-page page-config-page">
        <p className="page-config-note">Changes here apply to {page.name} only.</p>
        <CardStylingSection/>
        <AccordionSection title="Display">
            <div className="input-group-container">
                <p className="input-label" id="splash-art-mode-label">Splash art:</p>
                <div className="card-layout-options" role="radiogroup" aria-labelledby="splash-art-mode-label">
                    {SPLASH_ART_MODES.map(mode =>
                        <label key={mode} className="card-layout-option">
                            <input type="radio" name="splashArtMode" value={mode} checked={page.splashArtMode === mode} onChange={() => updatePage("splashArtMode", mode)}/>
                            <span>{mode}</span>
                        </label>
                    )}
                </div>
            </div>
            <label className="page-config-check">
                <input type="checkbox" checked={page.isPreview} onChange={event => updatePage("isPreview", event.target.checked)}/>
                Preview page: skill tiles and passives only
            </label>
            {HIDE_OPTIONS[editor.type]?.map(({ setting, label }) =>
                <label key={setting} className="page-config-check">
                    <input type="checkbox" checked={page[setting]} onChange={event => updatePage(setting, event.target.checked)}/>
                    {label}
                </label>)}
            <div className="input-group-container">
                <p className="input-label">Skills:</p>
                <div className="page-config-buttons">
                    <button type="button" className="main-button" onClick={() => dispatch(setAllShortened(true))}>Shorten all skills</button>
                    <button type="button" className="main-button" onClick={() => dispatch(setAllShortened(false))}>Show all in full</button>
                </div>
            </div>
        </AccordionSection>
    </div>
}
