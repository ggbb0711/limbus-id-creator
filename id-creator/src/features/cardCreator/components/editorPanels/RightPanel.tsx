import React, { ReactElement } from "react"
import "./EditorPanels.css"
import { usePanelResize } from "./usePanelResize"
import CloseIcon from "assets/icons/CloseIcon"
import { getSkillView } from "features/cardCreator/skills/SkillRegistry"
import { useCardSelector } from "features/cardCreator/hooks/useCardInfo"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext"

function renderSkillPage(skill: SkillDetail, index: number): ReactElement {
    const { InputPage } = getSkillView(skill.type)
    return <InputPage key={skill.inputId} index={index}/>
}

export default function RightPanel({ index, onClose }: { index: number, onClose: () => void }): ReactElement {
    const skill = useCardSelector(info => info.skillDetails[index])
    const { panelRef, startResize, style } = usePanelResize("skillPanelWidth", "right", onClose, 420)
    const readOnly = useReadOnly()

    return <aside className="editor-panel editor-panel-right" ref={panelRef} style={style} aria-label="Selected skill">
        <div className="editor-panel-header">
            <h2 className="editor-panel-title">Selected skill</h2>
            <button type="button" className="editor-panel-icon" aria-label="Close the skill panel" onClick={onClose}><CloseIcon/></button>
        </div>
        <div className="editor-panel-content">
            {skill
                ? <fieldset className="editor-panel-fieldset" disabled={readOnly}>{renderSkillPage(skill, index)}</fieldset>
                : <p className="editor-panel-empty">Pick a skill in the Skills tab or click one on the card.</p>}
        </div>
        <div className="editor-panel-resize" onMouseDown={startResize}/>
    </aside>
}
