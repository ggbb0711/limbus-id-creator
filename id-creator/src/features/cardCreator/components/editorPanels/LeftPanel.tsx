import React, { ReactElement } from "react"
import "./EditorPanels.css"
import CloseIcon from "assets/icons/CloseIcon"
import InfoStatPage from "features/cardCreator/components/inputTab/inputStatPage/InfoStatPage"
import PageConfigPage from "features/cardCreator/components/inputTab/inputStatPage/PageConfigPage"
import SkillGrid from "features/cardCreator/components/skillGrid/SkillGrid"
import { usePanelResize } from "./usePanelResize"
import { useReadOnly } from "features/cardCreator/contexts/ReadOnlyContext"

export enum LeftTab {
    General = "general",
    Skills = "skills",
    PageConfig = "pageConfig",
}

const TAB_LABELS: Record<LeftTab, string> = {
    [LeftTab.General]: "General & Stats",
    [LeftTab.Skills]: "Skills",
    [LeftTab.PageConfig]: "Page Config",
}

const STORAGE_KEY = "inputPanelWidth"

interface LeftPanelProps {
    tab: LeftTab
    onTab: (tab: LeftTab) => void
    onClose: () => void
    selectedIndex: number
    onSelectSkill: (index: number) => void
}

export default function LeftPanel({ tab, onTab, onClose, selectedIndex, onSelectSkill }: LeftPanelProps): ReactElement {
    const { panelRef, startResize, style } = usePanelResize(STORAGE_KEY, "left", onClose)
    const readOnly = useReadOnly()
    const tabs = Object.values(LeftTab).filter(option => !readOnly || option !== LeftTab.PageConfig)

    return <aside className="editor-panel editor-panel-left" ref={panelRef} style={style} aria-label="Card editor">
        <div className="editor-panel-header">
            <div className="editor-panel-tabs" role="tablist" aria-label="Editor sections">
                {tabs.map(option => <button key={option} type="button" role="tab" id={`left-tab-${option}`}
                    aria-selected={tab === option} aria-controls="left-panel-content" onClick={() => onTab(option)}>
                    {TAB_LABELS[option]}
                </button>)}
            </div>
            <button type="button" className="editor-panel-icon" aria-label="Close the editor panel" onClick={onClose}><CloseIcon/></button>
        </div>
        <div className="editor-panel-content" id="left-panel-content" role="tabpanel" aria-labelledby={`left-tab-${tab}`}>
            {tab === LeftTab.General && <fieldset className="editor-panel-fieldset" disabled={readOnly}><InfoStatPage/></fieldset>}
            {tab === LeftTab.Skills && <SkillGrid readOnly={readOnly} selectedIndex={selectedIndex} onSelect={onSelectSkill}/>}
            {tab === LeftTab.PageConfig && !readOnly && <PageConfigPage/>}
        </div>
        <div className="editor-panel-resize" onMouseDown={startResize}/>
    </aside>
}
