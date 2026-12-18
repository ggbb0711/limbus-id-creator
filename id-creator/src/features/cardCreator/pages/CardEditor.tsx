'use client'
import React, { ReactElement, useEffect, useState } from 'react';
import { shallowEqual } from 'react-redux';
import 'features/cardCreator/styles/EditorPage.css'
import DragAndDroppableSkillPreviewLayer from 'features/cardCreator/components/card/components/dragAndDroppableSkill/DragAndDroppableSkillPreviewLayer';
import SaveToolbar from 'features/cardCreator/components/saveToolbar/SaveToolbar';
import SaveStatusPill from 'features/cardCreator/components/saveStatusPill/SaveStatusPill';
import SettingMenu from 'features/cardCreator/components/settingMenu/SettingMenu';
import CardPreview from 'features/cardCreator/components/card/CardPreview';
import InputTabContainer from 'features/cardCreator/components/inputTab/inputTabContainer/InputTabContainer';
import ResetMenu from 'features/cardCreator/components/resetMenu/ResetMenu';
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

export default function CardEditor({ editor }: { editor: CardEditorDefinition }): ReactElement {
    const dispatch = useAppDispatch()
    const domRef = useCardDomRef()
    const customEffects = useAppSelector(state => editor.selectInfo(state).skillDetails.filter(isSkillType("CustomEffect")), shallowEqual)
    const [isResetMenuActive, setResetMenuActive] = useState(false)
    const [activeTab, setActiveTab] = useState(-1)

    const isRestored = usePersistCurrentCard(editor)
    const newerSave = useCheckRestoredSave(editor, isRestored)
    useBeforeUnloadWhileSaving()
    useEffect(() => registerCaptureTarget(editor.saveMode, domRef), [editor, domRef])

    function changeActiveTab(i: number) {
        setActiveTab(current => (current === i ? -2 : i))
    }

    return <CardEditorContext.Provider value={editor}>
        <ActiveTabContext.Provider value={setActiveTab}>
        <SettingMenu/>
        <SaveToolbar/>
        <SaveStatusPill/>
        {newerSave && <ConfirmDialog
            message={`A newer version of "${newerSave.name}" is in the cloud. Update to it?`}
            details={newerSave.isUnsaved ? ["Your unsaved changes to this card will be lost."] : []}
            confirmLabel="Update" cancelLabel="Keep mine"
            onConfirm={newerSave.update} onCancel={newerSave.keepMine}/>}
        <DragAndDroppableSkillPreviewLayer/>
        <StatusEffectPopupProvider customEffects={customEffects}>
            <div className={`editor-container`}>
                <SectionErrorBoundary context="inputTabs" label="editor panel">
                    <InputTabContainer
                        resetBtnHandler={() => setResetMenuActive(active => !active)}
                        activeTab={activeTab}
                        changeActiveTab={changeActiveTab} />
                </SectionErrorBoundary>
                <ResetMenu isActive={isResetMenuActive} setIsActive={setResetMenuActive} confirmFn={() => dispatch(editor.reset())} />
                <div className='preview-container'>
                    <SectionErrorBoundary context="cardPreview" label="card preview">
                        <CardPreview ref={domRef} changeActiveTab={setActiveTab}/>
                    </SectionErrorBoundary>
                </div>
            </div>
        </StatusEffectPopupProvider>
        </ActiveTabContext.Provider>
    </CardEditorContext.Provider>
}
