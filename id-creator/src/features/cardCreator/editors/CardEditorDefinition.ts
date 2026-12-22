import type { ComponentType, ReactNode } from "react"
import { createSelector, type UnknownAction } from "@reduxjs/toolkit"
import type { UseFormReturn } from "react-hook-form"
import type { RootState } from "stores/AppStore"
import { SaveLocation, type SaveMode } from "features/cardCreator/constants"
import type { CardInfo } from "features/cardCreator/types/CardInfo"
import type { ICardInfoBase } from "features/cardCreator/types/ICardInfoBase"
import type { RegisterNumber } from "features/cardCreator/hooks/useNumberRegister"
import { noActiveSaves, type ActiveSave, type ActiveSaves, type CardField, type CardSliceActions, type CardState, type MarkSavedPayload, type PageActions, type RenameSavePayload, type SaveRef, type SaveTarget, type SkillActions } from "features/cardCreator/stores/createCardSlice"
import type { ICardPage } from "features/cardCreator/types/ICardPage"
import { findPage, viewPage, type CardView } from "features/cardCreator/utils/card/pages"
import { migrateLegacyStatusEffects } from "features/cardCreator/utils/keywords/legacyStatusEffects"
import { hashCard } from "features/cardCreator/utils/save/hashCard"

export type CardType = "id" | "ego"

export type BaseCardField = CardField<ICardInfoBase>

export interface UploadLimits {
    sinnerIcon: number
    splashArt: number
}

export interface PreviewBodyProps<T extends CardInfo> {
    info: CardView<T>
    skills: ReactNode
}

export interface StatFieldsProps<T extends CardInfo> {
    form: UseFormReturn<T>
    registerNumber: RegisterNumber<T>
}

export interface CardEditorConfig<T extends CardInfo> {
    type: CardType
    label: string
    generalSectionTitle: string
    saveMode: SaveMode
    actions: CardSliceActions<T>
    select(state: RootState): CardState<T>
    migrate(raw: unknown): T
    uploadLimits: UploadLimits
    iconPickerClass: string
    PreviewBody: ComponentType<PreviewBodyProps<T>>
    GeneralFields?: ComponentType<StatFieldsProps<T>>
    StatsSection: ComponentType<StatFieldsProps<T>>
}

export interface CardEditorDefinition {
    type: CardType
    label: string
    generalSectionTitle: string
    saveMode: SaveMode
    uploadLimits: UploadLimits
    iconPickerClass: string
    skillActions: SkillActions
    pageActions: PageActions
    selectInfo(state: RootState): CardInfo
    selectOpenPage(state: RootState): ICardPage
    selectPageView(state: RootState): CardView<CardInfo>
    selectLoadId(state: RootState): number
    selectActiveSaves(state: RootState): ActiveSaves
    selectActiveSave(state: RootState, location: SaveLocation): ActiveSave | null
    selectSaveLocation(state: RootState): SaveLocation
    selectIsUnsaved(state: RootState, location: SaveLocation): boolean
    migrate(raw: unknown): CardInfo
    load(raw: unknown): UnknownAction
    restore(raw: unknown, activeSaves?: ActiveSaves): UnknownAction
    loadSave(raw: unknown, location: SaveLocation, save: SaveRef): UnknownAction
    markSaved(payload: MarkSavedPayload): UnknownAction
    renameActiveSave(payload: RenameSavePayload): UnknownAction
    forgetActiveSave(payload: SaveTarget): UnknownAction
    setSaveLocation(location: SaveLocation): UnknownAction
    reset(): UnknownAction
    setInfo(info: CardInfo): UnknownAction
    updateBaseField<K extends BaseCardField>(field: K, value: ICardInfoBase[K]): UnknownAction
    PreviewBody: ComponentType<PreviewBodyProps<CardInfo>>
    GeneralFields?: ComponentType<StatFieldsProps<CardInfo>>
    StatsSection: ComponentType<StatFieldsProps<CardInfo>>
}

export function defineCardEditor<T extends CardInfo>(config: CardEditorConfig<T>): CardEditorDefinition {
    const { actions, select, migrate } = config
    const migrateFully = (raw: unknown): T => {
        const info = migrate(raw)
        return { ...info, skillDetails: migrateLegacyStatusEffects(info.skillDetails) }
    }
    const restoreLink = (save: ActiveSave | null, stored: unknown, info: T): ActiveSave | null =>
        save && hashCard(stored) === save.savedHash ? { ...save, savedHash: hashCard(info) } : save
    const selectOpenPage = (state: RootState) => findPage(select(state).value, select(state).pageId)
    const selectActiveSave = (state: RootState, location: SaveLocation) => {
        const active = select(state).activeSaves[location]
        return location === SaveLocation.Cloud && active?.userId !== state.auth.user?.id ? null : active
    }
    return {
        type: config.type,
        label: config.label,
        generalSectionTitle: config.generalSectionTitle,
        saveMode: config.saveMode,
        uploadLimits: config.uploadLimits,
        iconPickerClass: config.iconPickerClass,
        skillActions: {
            addSkill: actions.addSkill,
            updateSkill: actions.updateSkill,
            deleteSkill: actions.deleteSkill,
            moveSkill: actions.moveSkill,
            setSkillHidden: actions.setSkillHidden,
            setSkillShortened: actions.setSkillShortened,
            setAllShortened: actions.setAllShortened,
        },
        pageActions: {
            addPage: actions.addPage,
            deletePage: actions.deletePage,
            renamePage: actions.renamePage,
            movePage: actions.movePage,
            selectPage: actions.selectPage,
            updatePage: actions.updatePage,
        },
        selectInfo: state => select(state).value,
        selectOpenPage,
        selectPageView: createSelector([state => select(state).value, selectOpenPage], (info, page) => viewPage<CardInfo>(info, page)),
        selectLoadId: state => select(state).loadId,
        selectActiveSaves: state => select(state).activeSaves,
        selectActiveSave,
        selectSaveLocation: state => state.auth.user ? select(state).saveLocation ?? SaveLocation.Cloud : SaveLocation.Local,
        selectIsUnsaved: createSelector(
            [state => select(state).value, selectActiveSave],
            (info, active) => active !== null && hashCard(info) !== active.savedHash,
        ),
        migrate,
        load: raw => actions.loadInfo(migrateFully(raw)),
        restore: (raw, activeSaves = noActiveSaves()) => {
            const info = migrateFully(raw)
            return actions.restoreCard({
                info,
                activeSaves: {
                    [SaveLocation.Cloud]: restoreLink(activeSaves[SaveLocation.Cloud], raw, info),
                    [SaveLocation.Local]: restoreLink(activeSaves[SaveLocation.Local], raw, info),
                },
            })
        },
        loadSave: (raw, location, save) => actions.loadSave({ info: migrateFully(raw), location, save }),
        markSaved: actions.markSaved,
        renameActiveSave: actions.renameActiveSave,
        forgetActiveSave: actions.forgetActiveSave,
        setSaveLocation: actions.setSaveLocation,
        reset: () => actions.resetInfo(),
        setInfo: info => actions.setInfo(info as T),
        updateBaseField: (field, value) => actions.updateField(field as unknown as CardField<T>, value as unknown as T[CardField<T>]),
        PreviewBody: config.PreviewBody as unknown as ComponentType<PreviewBodyProps<CardInfo>>,
        GeneralFields: config.GeneralFields as unknown as ComponentType<StatFieldsProps<CardInfo>> | undefined,
        StatsSection: config.StatsSection as unknown as ComponentType<StatFieldsProps<CardInfo>>,
    }
}
