import { PayloadAction, UnknownAction } from "@reduxjs/toolkit"
import { SaveLocation } from "features/cardCreator/constants"
import { ICardInfoBase } from "features/cardCreator/types/ICardInfoBase"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { reorderSkills } from "features/cardCreator/utils/card/reorderSkills"
import { hashCard } from "features/cardCreator/utils/save/hashCard"

export interface SaveRef {
    id: string
    name: string
    saveTime?: string
    userId?: string
}

export interface ActiveSave extends SaveRef {
    savedHash: string
}

export type ActiveSaves = Record<SaveLocation, ActiveSave | null>

export interface CardState<T> {
    value: T
    loadId: number
    activeSaves: ActiveSaves
    saveLocation: SaveLocation | null
}

export interface RestoreCardPayload<T> {
    info: T
    activeSaves: ActiveSaves
}

export interface LoadSavePayload<T> {
    info: T
    location: SaveLocation
    save: SaveRef
}

export interface MarkSavedPayload {
    location: SaveLocation
    save: SaveRef
    savedHash: string
}

export interface SaveTarget {
    location: SaveLocation
    id: string
}

export interface RenameSavePayload extends SaveTarget {
    name: string
}

export interface CardLimits {
    maxSkills: number
}

export type CardField<T> = Exclude<keyof T, "skillDetails">

export interface FieldUpdate<T> {
    field: CardField<T>
    value: T[CardField<T>]
}

export const noActiveSaves = (): ActiveSaves => ({ [SaveLocation.Cloud]: null, [SaveLocation.Local]: null })

export const createCardState = <T>(value: T): CardState<T> => ({ value, loadId: 0, activeSaves: noActiveSaves(), saveLocation: null })

export interface SkillActions {
    addSkill(skill: SkillDetail): UnknownAction
    updateSkill(payload: { index: number, skill: SkillDetail }): UnknownAction
    deleteSkill(inputId: string): UnknownAction
    moveSkill(payload: { fromId: string, toId: string }): UnknownAction
}

export interface CardSliceActions<T> extends SkillActions {
    loadInfo(info: T): UnknownAction
    restoreCard(payload: RestoreCardPayload<T>): UnknownAction
    loadSave(payload: LoadSavePayload<T>): UnknownAction
    markSaved(payload: MarkSavedPayload): UnknownAction
    renameActiveSave(payload: RenameSavePayload): UnknownAction
    forgetActiveSave(payload: SaveTarget): UnknownAction
    setSaveLocation(location: SaveLocation): UnknownAction
    setInfo(info: T): UnknownAction
    resetInfo(): UnknownAction
    updateField<K extends CardField<T>>(field: K, value: T[K]): UnknownAction
}

export function createCardReducers<T extends ICardInfoBase>(createDefault: () => T, { maxSkills }: CardLimits) {
    return {
        loadInfo(state: CardState<T>, action: PayloadAction<T>) {
            state.value = action.payload
            state.loadId += 1
        },
        restoreCard(state: CardState<T>, action: PayloadAction<RestoreCardPayload<T>>) {
            state.value = action.payload.info
            state.loadId += 1
            state.activeSaves = action.payload.activeSaves
        },
        loadSave(state: CardState<T>, action: PayloadAction<LoadSavePayload<T>>) {
            const { info, location, save } = action.payload
            state.value = info
            state.loadId += 1
            state.activeSaves[location] = { ...save, savedHash: hashCard(info) }
        },
        markSaved(state: CardState<T>, action: PayloadAction<MarkSavedPayload>) {
            const { location, save, savedHash } = action.payload
            state.activeSaves[location] = { ...save, savedHash }
        },
        renameActiveSave(state: CardState<T>, action: PayloadAction<RenameSavePayload>) {
            const active = state.activeSaves[action.payload.location]
            if (active?.id === action.payload.id) active.name = action.payload.name
        },
        forgetActiveSave(state: CardState<T>, action: PayloadAction<SaveTarget>) {
            if (state.activeSaves[action.payload.location]?.id === action.payload.id) state.activeSaves[action.payload.location] = null
        },
        setSaveLocation(state: CardState<T>, action: PayloadAction<SaveLocation>) {
            state.saveLocation = action.payload
        },
        setInfo(state: CardState<T>, action: PayloadAction<T>) {
            state.value = action.payload
        },
        resetInfo(state: CardState<T>) {
            state.value = createDefault()
            state.loadId += 1
            state.activeSaves = noActiveSaves()
        },
        updateField: {
            reducer(state: CardState<T>, action: PayloadAction<FieldUpdate<T>>) {
                state.value[action.payload.field] = action.payload.value
            },
            prepare<K extends CardField<T>>(field: K, value: T[K]) {
                return { payload: { field, value } as FieldUpdate<T> }
            },
        },
        addSkill(state: CardState<T>, action: PayloadAction<SkillDetail>) {
            if (state.value.skillDetails.length < maxSkills) state.value.skillDetails.push(action.payload)
        },
        updateSkill(state: CardState<T>, action: PayloadAction<{ index: number; skill: SkillDetail }>) {
            state.value.skillDetails[action.payload.index] = action.payload.skill
        },
        deleteSkill(state: CardState<T>, action: PayloadAction<string>) {
            state.value.skillDetails = state.value.skillDetails.filter(skill => skill.inputId !== action.payload)
        },
        moveSkill(state: CardState<T>, action: PayloadAction<{ fromId: string; toId: string }>) {
            const result = reorderSkills(state.value.skillDetails, action.payload.fromId, action.payload.toId)
            if (result) state.value.skillDetails = result.list
        },
    }
}
