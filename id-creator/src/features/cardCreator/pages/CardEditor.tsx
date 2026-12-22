'use client'
import React, { ReactElement, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { shallowEqual } from 'react-redux';
import 'features/cardCreator/styles/EditorPage.css'
import DragAndDroppableSkillPreviewLayer from 'features/cardCreator/components/card/components/dragAndDroppableSkill/DragAndDroppableSkillPreviewLayer';
import SaveToolbar from 'features/cardCreator/components/saveToolbar/SaveToolbar';
import SaveStatusPill from 'features/cardCreator/components/saveStatusPill/SaveStatusPill';
import SettingMenu from 'features/cardCreator/components/settingMenu/SettingMenu';
import CardPreview, { PageCaptureHandle, PageCaptureHost } from 'features/cardCreator/components/card/CardPreview';
import LeftPanel, { LeftTab } from 'features/cardCreator/components/editorPanels/LeftPanel';
import RightPanel from 'features/cardCreator/components/editorPanels/RightPanel';
import ResetIcon from 'assets/icons/ResetIcon';
import ResetMenu from 'features/cardCreator/components/resetMenu/ResetMenu';
import PageTabs from 'features/cardCreator/components/pageTabs/PageTabs';
import { useCardDomRef } from 'features/cardCreator/contexts/CardDomRefContext';
import CardEditorContext from 'features/cardCreator/editors/CardEditorContext';
import { CardEditorDefinition } from 'features/cardCreator/editors/CardEditorDefinition';
import { usePersistCurrentCard } from 'features/cardCreator/hooks/usePersistCurrentCard';
import { useCheckRestoredSave } from 'features/cardCreator/hooks/useCheckRestoredSave';
import ConfirmDialog from 'components/ui/confirmDialog/ConfirmDialog';
import { useAppDispatch, useAppSelector } from 'stores/AppStore';
import { StatusEffectPopupProvider } from 'features/cardCreator/contexts/StatusEffectPopupContext';
import SectionErrorBoundary from "components/errorBoundary/SectionErrorBoundary";
import { ActiveTabContext } from 'features/cardCreator/contexts/ActiveTabContext';
import { isSkillType } from 'features/cardCreator/types/SkillDetail';
import { registerCaptureTarget } from 'features/cardCreator/utils/save/runCloudSave';
import { useBeforeUnloadWhileSaving } from 'features/cardCreator/hooks/useBeforeUnloadWhileSaving';

const MOBILE_QUERY = "(max-width: 768px)"
const isMobile = () => window.matchMedia(MOBILE_QUERY).matches

export default function CardEditor({ editor }: { editor: CardEditorDefinition }): ReactElement {
    const dispatch = useAppDispatch()
    const domRef = useCardDomRef()
    const customEffects = useAppSelector(state => editor.selectInfo(state).skillDetails.filter(isSkillType("CustomEffect")), shallowEqual)
    const [isResetMenuActive, setResetMenuActive] = useState(false)
    const [activeTab, setActiveTab] = useState(-1)

    const isRestored = usePersistCurrentCard(editor)
    const newerSave = useCheckRestoredSave(editor, isRestored)
    useBeforeUnloadWhileSaving()
    const captureRef = useRef<PageCaptureHandle>(null)
    const pages = useAppSelector(state => editor.selectInfo(state).pages)
    const renderPagePng = useCallback(async (pageId: string) => {
        if (!captureRef.current) throw new Error("The card preview is not on the page")
        const { default: TurnRefToImg } = await import("features/cardCreator/utils/image/TurnRefToImg")
        return captureRef.current.render(pageId, ref => TurnRefToImg(ref))
    }, [])
    useEffect(() => registerCaptureTarget(editor.saveMode, async pageId => {
        if (!captureRef.current) throw new Error("The card preview is not on the page")
        return captureRef.current.capture(pageId)
    }), [editor])

    const [leftOpen, setLeftOpen] = useState(() => !isMobile())
    const [rightOpen, setRightOpen] = useState(false)
    const [leftTab, setLeftTab] = useState(LeftTab.General)

    const toggleLeft = () => {
        setLeftOpen(open => !open)
        if (isMobile()) setRightOpen(false)
    }
    const toggleRight = () => {
        setRightOpen(open => !open)
        if (isMobile()) setLeftOpen(false)
    }
    const closeLeft = useCallback(() => setLeftOpen(false), [])
    const openSkill = useCallback((update: SetStateAction<number>) => {
        setActiveTab(update)
        setRightOpen(true)
        if (isMobile()) setLeftOpen(false)
    }, [])

    return <CardEditorContext.Provider value={editor}>
        <ActiveTabContext.Provider value={setActiveTab}>
        <SettingMenu/>
        <SaveToolbar panels={{ leftOpen, rightOpen, toggleLeft, toggleRight }} downloads={{ pages, renderPage: renderPagePng }}/>
        <SaveStatusPill/>
        {newerSave && <ConfirmDialog
            message={`A newer version of "${newerSave.name}" is in the cloud. Update to it?`}
            details={newerSave.isUnsaved ? ["Your unsaved changes to this card will be lost."] : []}
            confirmLabel="Update" cancelLabel="Keep mine"
            onConfirm={newerSave.update} onCancel={newerSave.keepMine}/>}
        <DragAndDroppableSkillPreviewLayer/>
        <StatusEffectPopupProvider customEffects={customEffects}>
            <div className="editor-container">
                <div className="editor-workspace">
                    {leftOpen && <SectionErrorBoundary context="inputTabs" label="editor panel">
                        <LeftPanel tab={leftTab} onTab={setLeftTab} onClose={closeLeft} selectedIndex={activeTab} onSelectSkill={openSkill}/>
                    </SectionErrorBoundary>}
                    <main className="editor-main">
                        <div className='preview-container'>
                            <SectionErrorBoundary context="cardPreview" label="card preview">
                                <CardPreview ref={domRef} changeActiveTab={openSkill}/>
                                <PageCaptureHost ref={captureRef}/>
                            </SectionErrorBoundary>
                        </div>
                    </main>
                    {rightOpen && <SectionErrorBoundary context="skillPanel" label="skill panel">
                        <RightPanel index={activeTab} onClose={() => setRightOpen(false)}/>
                    </SectionErrorBoundary>}
                </div>
                <footer className="editor-footer">
                    <button type="button" className="editor-footer-reset" aria-label="Reset card" title="Reset card" onClick={() => setResetMenuActive(active => !active)}>
                        <ResetIcon/>
                    </button>
                    <SectionErrorBoundary context="pageTabs" label="page tabs">
                        <PageTabs/>
                    </SectionErrorBoundary>
                </footer>
                <ResetMenu isActive={isResetMenuActive} setIsActive={setResetMenuActive} confirmFn={() => dispatch(editor.reset())} />
            </div>
        </StatusEffectPopupProvider>
        </ActiveTabContext.Provider>
    </CardEditorContext.Provider>
}
