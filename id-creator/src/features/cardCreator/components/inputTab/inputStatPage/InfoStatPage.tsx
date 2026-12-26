import React, { ReactElement } from "react";
import "../InputPage.css"
import "./InputStatPage.css"
import DeleteIcon from "assets/icons/DeleteIcon";
import AccordionSection from "components/ui/accordionSection/AccordionSection";
import SinnerSplashArtRepositionInput, { SplashTransform } from "./sinnerSplashArtRepositionInput/SinnerSplashArtRepositionInput";
import SplashArtTransformFields from "./sinnerSplashArtRepositionInput/SplashArtTransformFields";
import { useOpenPage } from "features/cardCreator/hooks/useCardInfo";
import SinnerIconPicker from "./sinnerIconPicker/SinnerIconPicker";
import ImageUploadField from "features/cardCreator/components/shared/ImageUploadField";
import ColorPicker from "features/cardCreator/components/colorPicker/ColorPicker";
import { STAT_PAGE_COLOR_GROUPS } from "features/cardCreator/components/colorPicker/ColorPresets";
import { useInfoForm } from "features/cardCreator/hooks/useInfoForm";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { EditOnly } from "features/cardCreator/contexts/ReadOnlyContext";
import { CardInfo } from "features/cardCreator/types/CardInfo";

export default function InfoStatPage(): ReactElement {
    const editor = useCardEditor()
    const [page, updatePage] = useOpenPage()
    const form = useInfoForm<CardInfo>()
    const { register, setValue, watch, registerNumber } = form
    const { GeneralFields, StatsSection } = editor

    const splashArt = watch("splashArt")
    const sinnerColor = watch("sinnerColor")

    function moveSplashArt(value: SplashTransform) {
        updatePage("splashArtScale", value.scale)
        updatePage("splashArtTranslation", value.translation)
    }

    return <div className="input-page input-stat-page">
        <AccordionSection title={editor.generalSectionTitle}>
            <div className="sinner-icon-input-container">
                <p>Pick the sinner icon: </p>
                <SinnerIconPicker/>
                <EditOnly>
                    <ImageUploadField id="sinner-icon-image-input" buttonText="Upload sinner icon" maxSize={editor.uploadLimits.sinnerIcon}
                        onChange={(url) => setValue("sinnerIcon", url)}/>
                </EditOnly>
            </div>
            <EditOnly>
            <div className="sinner-color-input-container">
                <p>Pick a color for your sinner: </p>
                <ColorPicker presets={STAT_PAGE_COLOR_GROUPS} className="sinner-color-input" id="sinnerColor" value={sinnerColor} onChange={(color) => setValue("sinnerColor", color)}/>
            </div>
            {splashArt &&
                <div className="input-group-container">
                    <p>Drag and zoom on this circle to place the splash art on {page.name}:</p>
                    <SinnerSplashArtRepositionInput scale={page.splashArtScale} translation={page.splashArtTranslation} onChange={moveSplashArt}/>
                    <SplashArtTransformFields scale={page.splashArtScale} translation={page.splashArtTranslation} onChange={moveSplashArt}/>
                    <button type="button" onClick={() => setValue("splashArt", "")} className="main-button">
                        <p className="center-element delete-txt"><DeleteIcon/> Delete splash art</p>
                    </button>
                </div>}
            <ImageUploadField id="splash-art-image-input" buttonText="Upload splash art" maxSize={editor.uploadLimits.splashArt}
                onChange={(url) => setValue("splashArt", url)}/>
            </EditOnly>
            <div className="input-group-container">
                <div className="input-container">
                    <label className="input-label" htmlFor="title">Title: </label>
                    <input type="text" className="input stat-page-input-border block" id="title" {...register("title")}/>
                </div>
            </div>
            <div className="input-group-container">
                <div className="input-container">
                    <label className="input-label" htmlFor="name">Name: </label>
                    <input type="text" className="input stat-page-input-border" id="name" {...register("name")}/>
                </div>
            </div>
            {GeneralFields && <GeneralFields form={form} registerNumber={registerNumber}/>}
        </AccordionSection>
        <StatsSection form={form} registerNumber={registerNumber}/>
    </div>
}
