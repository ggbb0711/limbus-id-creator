import { useEffect, useRef, useState } from "react"
import { useStore } from "react-redux"
import { SaveInfoApi } from "features/cardCreator/api/SaveInfoApi"
import { SaveLocation } from "features/cardCreator/constants"
import { CardEditorDefinition } from "features/cardCreator/editors/CardEditorDefinition"
import { CardInfo } from "features/cardCreator/types/CardInfo"
import { ISaveFile } from "features/cardCreator/types/ISaveFile"
import { RootState, useAppDispatch, useAppSelector } from "stores/AppStore"
import { parseServerDate } from "utils/formatDisplayDate"

interface FoundSave {
    save: ISaveFile<CardInfo>
    loadId: number
}

export interface NewerSave {
    name: string
    isUnsaved: boolean
    update: () => void
    keepMine: () => void
}

const SAVE_TIME_TOLERANCE_MS = 1
const GONE_STATUSES: unknown[] = [403, 404]

function isNewer(serverTime: string, knownTime: string | undefined): boolean {
    const server = parseServerDate(serverTime)
    const known = knownTime ? parseServerDate(knownTime) : null
    return server !== null && known !== null && server.getTime() - known.getTime() > SAVE_TIME_TOLERANCE_MS
}

export function useCheckRestoredSave(editor: CardEditorDefinition, isRestored: boolean): NewerSave | null {
    const dispatch = useAppDispatch()
    const store = useStore<RootState>()
    const { saveMode } = editor
    const userId = useAppSelector(state => state.auth.user?.id)
    const activeSaveId = useAppSelector(state => editor.selectSaveLocation(state) === SaveLocation.Cloud
        ? editor.selectActiveSave(state, SaveLocation.Cloud)?.id
        : undefined)
    const loadId = useAppSelector(editor.selectLoadId)
    const isUnsaved = useAppSelector(state => editor.selectIsUnsaved(state, SaveLocation.Cloud))
    const restoredSaveId = useRef<string | null>(null)
    const [found, setFound] = useState<FoundSave | null>(null)

    useEffect(() => {
        if (isRestored) restoredSaveId.current = editor.selectActiveSaves(store.getState())[SaveLocation.Cloud]?.id ?? null
    }, [editor, isRestored, store])

    useEffect(() => {
        if (!isRestored || !activeSaveId || activeSaveId !== restoredSaveId.current) return
        restoredSaveId.current = null
        const checkedLoadId = editor.selectLoadId(store.getState())

        async function check(saveId: string) {
            const { data: save, error } = await dispatch(SaveInfoApi.endpoints.getSave.initiate({ saveId, saveMode }, { forceRefetch: true, subscribe: false }))
            const state = store.getState()
            const active = editor.selectActiveSave(state, SaveLocation.Cloud)
            const isSaving = state.saveJobs.jobs.some(job => job.saveId === saveId)
            if (active?.id !== saveId || editor.selectLoadId(state) !== checkedLoadId || isSaving) return
            if (error && "status" in error && GONE_STATUSES.includes(error.status)) {
                dispatch(editor.forgetActiveSave({ location: SaveLocation.Cloud, id: saveId }))
                return
            }
            if (!save) return
            if (save.name !== active.name) dispatch(editor.renameActiveSave({ location: SaveLocation.Cloud, id: saveId, name: save.name }))
            if (isNewer(save.saveTime, active.saveTime)) setFound({ save, loadId: checkedLoadId })
        }

        check(activeSaveId)
    }, [activeSaveId, dispatch, editor, isRestored, saveMode, store])

    if (!found || found.loadId !== loadId || found.save.id !== activeSaveId) return null
    const { save } = found
    return {
        name: save.name,
        isUnsaved,
        update: () => {
            dispatch(editor.loadSave(save.saveInfo, SaveLocation.Cloud, { id: save.id, name: save.name, saveTime: save.saveTime, userId }))
            setFound(null)
        },
        keepMine: () => setFound(null),
    }
}
