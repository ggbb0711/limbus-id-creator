import React, { Dispatch, ReactElement, SetStateAction, forwardRef, useState } from "react";
import './styles/Card.css'
import SkillDetailContainer from "./components/skillDetailContainer/SkillDetailContainer";
import CardZoomShell from "./components/cardZoomShell/CardZoomShell";
import { useAppSelector } from "stores/AppStore";
import { useSkillActions } from "features/cardCreator/hooks/useSkillActions";
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { staticImageUrl } from "utils/image/staticImageUrl";

interface CardPreviewProps {
    changeActiveTab: Dispatch<SetStateAction<number>>
}

const CardPreview = forwardRef<HTMLDivElement, CardPreviewProps>(({ changeActiveTab }, ref): ReactElement => {
    const editor = useCardEditor()
    const info = useAppSelector(editor.selectInfo)
    const [isDragging, setIsDragging] = useState(false)
    const skillActions = useSkillActions()
    const { PreviewBody } = editor

    const isVertical = info.cardLayout === "Vertical"
    const sizeStyle = isVertical ? { width: info.cardWidth } : { height: info.cardHeight }

    const skills = <SkillDetailContainer skillActions={skillActions} skillDetails={info.skillDetails} draggingHandler={setIsDragging} changeActiveTab={changeActiveTab} layout={info.cardLayout} cardHeight={info.cardHeight}/>

    return (
        <CardZoomShell isDragging={isDragging}>
            <div className={`Card ${isVertical ? "vertical" : "horizontal"}`} style={sizeStyle} ref={ref}>
                {!isVertical && info.sinnerIcon && <img className="sinner-icon-background" src={staticImageUrl(info.sinnerIcon)} alt="" />}
                <div className="Card-container">
                    <PreviewBody info={info} skills={skills}/>
                </div>
            </div>
        </CardZoomShell>
    )
})

CardPreview.displayName = "CardPreview"

export default CardPreview
