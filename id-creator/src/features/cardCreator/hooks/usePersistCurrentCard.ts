import { useEffect, useState } from "react"
import { useStore } from "react-redux"
import { appConfig } from "config/env.client"
import { CardEditorDefinition } from "features/cardCreator/editors/CardEditorDefinition"
import { setSettingMenuSaveMode } from "features/cardCreator/stores/SettingMenuSlice"
import { CURRENT_CARD_KEY, currentCardTable } from "features/cardCreator/utils/save/indexDB"
import { safeDb } from "features/cardCreator/utils/save/safeDb"
import { RootState, useAppDispatch, useAppSelector } from "stores/AppStore"

export function usePersistCurrentCard(editor: CardEditorDefinition): boolean {
    const dispatch = useAppDispatch()
    const store = useStore<RootState>()
    const value = useAppSelector(editor.selectInfo)
    const activeSaves = useAppSelector(editor.selectActiveSaves)
    const { saveMode } = editor
    const [isRestored, setIsRestored] = useState(false)

    useEffect(() => {
        let cancelled = false
        setIsRestored(false)
        safeDb(() => currentCardTable(saveMode).get(CURRENT_CARD_KEY), "restoreCurrentCard").then(result => {
            if (cancelled) return
            const state = store.getState()
            const isCardOpen = editor.selectLoadId(state) > 0 || Object.values(editor.selectActiveSaves(state)).some(Boolean)
            if (result.ok && result.data && !isCardOpen) {
                const { activeSaves: storedSaves, ...card } = result.data
                dispatch(editor.restore(card, storedSaves))
            }
            dispatch(setSettingMenuSaveMode(saveMode))
            setIsRestored(true)
        })
        return () => {
            cancelled = true
        }
    }, [dispatch, editor, saveMode, store])

    useEffect(() => {
        if (!isRestored) return
        const timer = setTimeout(() => {
            safeDb(() => currentCardTable(saveMode).put({ ...value, activeSaves, localSaveId: CURRENT_CARD_KEY }), "autosaveCurrentCard")
        }, appConfig.timing.autosaveDebounceMs)
        return () => clearTimeout(timer)
    }, [isRestored, value, activeSaves, saveMode])

    return isRestored
}
