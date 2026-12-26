'use client'
import React, { ReactElement, SetStateAction, useCallback, useMemo, useRef, useState } from "react";
import { Provider } from "react-redux";
import PanelIcon from "assets/icons/PanelIcon";
import SectionErrorBoundary from "components/errorBoundary/SectionErrorBoundary";
import CreatorProviders from "features/cardCreator/CreatorProviders";
import CardPreview from "features/cardCreator/components/card/CardPreview";
import LeftPanel, { LeftTab } from "features/cardCreator/components/editorPanels/LeftPanel";
import RightPanel from "features/cardCreator/components/editorPanels/RightPanel";
import PageTabs from "features/cardCreator/components/pageTabs/PageTabs";
import { ReadOnlyProvider } from "features/cardCreator/contexts/ReadOnlyContext";
import { StatusEffectPopupProvider } from "features/cardCreator/contexts/StatusEffectPopupContext";
import CardEditorContext, { useCardEditor } from "features/cardCreator/editors/CardEditorContext";
import { CardType } from "features/cardCreator/editors/CardEditorDefinition";
import { CARD_EDITORS } from "features/cardCreator/editors/cardEditors";
import { isSkillType } from "features/cardCreator/types/SkillDetail";
import { makeStore, useAppSelector } from "stores/AppStore";
import "features/cardCreator/styles/EditorPage.css";
import "./CardViewer.css";

const MOBILE_QUERY = "(max-width: 768px)"
const isMobile = () => window.matchMedia?.(MOBILE_QUERY).matches ?? false

function ViewerBody(): ReactElement {
    const editor = useCardEditor()
    const skillDetails = useAppSelector(state => editor.selectInfo(state).skillDetails)
    const customEffects = useMemo(() => skillDetails.filter(isSkillType("CustomEffect")), [skillDetails])
    const cardRef = useRef<HTMLDivElement>(null)
    const [leftOpen, setLeftOpen] = useState(() => !isMobile())
    const [rightOpen, setRightOpen] = useState(false)
    const [tab, setTab] = useState(LeftTab.General)
    const [activeIndex, setActiveIndex] = useState(-1)

    const toggleLeft = () => {
        setLeftOpen(open => !open)
        if (isMobile()) setRightOpen(false)
    }
    const toggleRight = () => {
        setRightOpen(open => !open)
        if (isMobile()) setLeftOpen(false)
    }
    const openSkill = useCallback((update: SetStateAction<number>) => {
        setActiveIndex(update)
        setRightOpen(true)
        if (isMobile()) setLeftOpen(false)
    }, [])

    return <StatusEffectPopupProvider customEffects={customEffects}>
        <div className="editor-container card-viewer">
            <div className="editor-workspace">
                {leftOpen && <SectionErrorBoundary context="viewerInfo" label="card info">
                    <LeftPanel tab={tab} onTab={setTab} onClose={() => setLeftOpen(false)} selectedIndex={activeIndex} onSelectSkill={openSkill}/>
                </SectionErrorBoundary>}
                <main className="editor-main">
                    <div className="preview-container">
                        <SectionErrorBoundary context="viewerPreview" label="card preview">
                            <CardPreview ref={cardRef} readOnly changeActiveTab={openSkill}/>
                        </SectionErrorBoundary>
                    </div>
                </main>
                {rightOpen && <SectionErrorBoundary context="viewerSkill" label="skill panel">
                    <RightPanel index={activeIndex} onClose={() => setRightOpen(false)}/>
                </SectionErrorBoundary>}
            </div>
            <footer className="editor-footer">
                <button type="button" className="card-viewer-toggle" aria-label="Card info panel" aria-pressed={leftOpen} onClick={toggleLeft}><PanelIcon side="left"/></button>
                <PageTabs readOnly/>
                <button type="button" className="card-viewer-toggle" aria-label="Skill panel" aria-pressed={rightOpen} onClick={toggleRight}><PanelIcon side="right"/></button>
            </footer>
        </div>
    </StatusEffectPopupProvider>
}

export default function CardViewer({ type, saveInfo }: { type: CardType, saveInfo: unknown }): ReactElement {
    const editor = CARD_EDITORS[type]
    const [store] = useState(() => {
        const viewerStore = makeStore()
        viewerStore.dispatch(editor.load(saveInfo))
        return viewerStore
    })
    return <Provider store={store}>
        <CardEditorContext.Provider value={editor}>
            <ReadOnlyProvider value={true}>
                <CreatorProviders>
                    <ViewerBody/>
                </CreatorProviders>
            </ReadOnlyProvider>
        </CardEditorContext.Provider>
    </Provider>
}
