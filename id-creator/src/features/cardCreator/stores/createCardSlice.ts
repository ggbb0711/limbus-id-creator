import { PayloadAction, UnknownAction } from "@reduxjs/toolkit"
import uuid from "react-uuid"
import { MAX_PAGES, PAGE_NAME_MAX_LENGTH, SaveLocation } from "features/cardCreator/constants"
import { ICardInfoBase } from "features/cardCreator/types/ICardInfoBase"
import { ICardPage, PageSetting } from "features/cardCreator/types/ICardPage"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { copyPage, findPage, nextPageName } from "features/cardCreator/utils/card/pages"
import { reorderBy } from "features/cardCreator/utils/card/reorderSkills"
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
    pageId: string | null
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

export type CardField<T> = Exclude<keyof T, "skillDetails" | "pages">

export interface PageUpdate {
    setting: PageSetting
    value: ICardPage[PageSetting]
}

export interface MovePayload {
    fromId: string
    toId: string
}

export interface FieldUpdate<T> {
    field: CardField<T>
    value: T[CardField<T>]
}

export const noActiveSaves = (): ActiveSaves => ({ [SaveLocation.Cloud]: null, [SaveLocation.Local]: null })

export const createCardState = <T>(value: T): CardState<T> => ({ value, pageId: null, loadId: 0, activeSaves: noActiveSaves(), saveLocation: null })

export interface SkillActions {
    addSkill(skill: SkillDetail): UnknownAction
    updateSkill(payload: { index: number, skill: SkillDetail }): UnknownAction
    deleteSkill(inputId: string): UnknownAction
    moveSkill(payload: MovePayload): UnknownAction
    setSkillHidden(payload: { skillId: string, hidden: boolean }): UnknownAction
    setSkillShortened(payload: { skillId: string, shortened: boolean }): UnknownAction
    setAllShortened(shortened: boolean): UnknownAction
}

export interface PageActions {
    addPage(): UnknownAction
    deletePage(pageId: string): UnknownAction
    renamePage(payload: { pageId: string, name: string }): UnknownAction
    movePage(payload: MovePayload): UnknownAction
    selectPage(pageId: string): UnknownAction
    updatePage<K extends PageSetting>(setting: K, value: ICardPage[K]): UnknownAction
}

export interface CardSliceActions<T> extends SkillActions, PageActions {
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

const openPage = <T extends ICardInfoBase>(state: CardState<T>): ICardPage => findPage(state.value, state.pageId)

export function createCardReducers<T extends ICardInfoBase>(createDefault: () => T, { maxSkills }: CardLimits) {
    return {
        loadInfo(state: CardState<T>, action: PayloadAction<T>) {
            state.value = action.payload
            state.pageId = null
            state.loadId += 1
        },
        restoreCard(state: CardState<T>, action: PayloadAction<RestoreCardPayload<T>>) {
            state.value = action.payload.info
            state.pageId = null
            state.loadId += 1
            state.activeSaves = action.payload.activeSaves
        },
        loadSave(state: CardState<T>, action: PayloadAction<LoadSavePayload<T>>) {
            const { info, location, save } = action.payload
            state.value = info
            state.pageId = null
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
            state.pageId = null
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
            if (state.value.skillDetails.length >= maxSkills) return
            const openId = openPage(state).id
            state.value.skillDetails.push(action.payload)
            for (const page of state.value.pages)
                page.skills.push({ skillId: action.payload.inputId, hidden: page.id !== openId, shortened: false })
        },
        updateSkill(state: CardState<T>, action: PayloadAction<{ index: number; skill: SkillDetail }>) {
            const previousId = state.value.skillDetails[action.payload.index]?.inputId
            state.value.skillDetails[action.payload.index] = action.payload.skill
            const nextId = action.payload.skill.inputId
            if (previousId === undefined || previousId === nextId) return
            for (const page of state.value.pages)
                for (const skill of page.skills) if (skill.skillId === previousId) skill.skillId = nextId
        },
        deleteSkill(state: CardState<T>, action: PayloadAction<string>) {
            state.value.skillDetails = state.value.skillDetails.filter(skill => skill.inputId !== action.payload)
            for (const page of state.value.pages) page.skills = page.skills.filter(skill => skill.skillId !== action.payload)
        },
        moveSkill(state: CardState<T>, action: PayloadAction<MovePayload>) {
            const page = openPage(state)
            const result = reorderBy(page.skills, skill => skill.skillId, action.payload.fromId, action.payload.toId)
            if (result) page.skills = result.list
        },
        setSkillHidden(state: CardState<T>, action: PayloadAction<{ skillId: string; hidden: boolean }>) {
            const skill = openPage(state).skills.find(s => s.skillId === action.payload.skillId)
            if (skill) skill.hidden = action.payload.hidden
        },
        setSkillShortened(state: CardState<T>, action: PayloadAction<{ skillId: string; shortened: boolean }>) {
            const skill = openPage(state).skills.find(s => s.skillId === action.payload.skillId)
            if (skill) skill.shortened = action.payload.shortened
        },
        setAllShortened(state: CardState<T>, action: PayloadAction<boolean>) {
            openPage(state).skills.forEach(skill => { skill.shortened = action.payload })
        },
        addPage: {
            reducer(state: CardState<T>, action: PayloadAction<string>) {
                const pages = state.value.pages
                if (pages.length >= MAX_PAGES) return
                const open = openPage(state)
                pages.splice(pages.indexOf(open) + 1, 0, copyPage(open, action.payload, nextPageName(pages)))
                state.pageId = action.payload
            },
            prepare() {
                return { payload: uuid() }
            },
        },
        deletePage(state: CardState<T>, action: PayloadAction<string>) {
            const pages = state.value.pages
            const index = pages.findIndex(page => page.id === action.payload)
            if (index < 0 || pages.length <= 1) return
            const wasOpen = openPage(state).id === action.payload
            pages.splice(index, 1)
            if (wasOpen) state.pageId = pages[Math.min(index, pages.length - 1)].id
        },
        renamePage(state: CardState<T>, action: PayloadAction<{ pageId: string; name: string }>) {
            const name = action.payload.name.trim().slice(0, PAGE_NAME_MAX_LENGTH)
            const page = state.value.pages.find(p => p.id === action.payload.pageId)
            if (page && name) page.name = name
        },
        movePage(state: CardState<T>, action: PayloadAction<MovePayload>) {
            const result = reorderBy(state.value.pages, page => page.id, action.payload.fromId, action.payload.toId)
            if (result) state.value.pages = result.list
        },
        selectPage(state: CardState<T>, action: PayloadAction<string>) {
            if (state.value.pages.some(page => page.id === action.payload)) state.pageId = action.payload
        },
        updatePage: {
            reducer(state: CardState<T>, action: PayloadAction<PageUpdate>) {
                const page = openPage(state) as unknown as Record<PageSetting, unknown>
                page[action.payload.setting] = action.payload.value
            },
            prepare<K extends PageSetting>(setting: K, value: ICardPage[K]) {
                return { payload: { setting, value } as PageUpdate }
            },
        },
    }
}
