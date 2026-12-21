import { createSlice, PayloadAction } from '@reduxjs/toolkit'
import { SaveMode } from 'features/cardCreator/constants'

export enum SettingMenuTab {
    Cloud = "Cloud",
    Local = "Local",
    CustomKeywords = "Custom keywords",
}

interface SettingMenuState {
    isSettingMenuActive: boolean
    settingMenuDisplayMode: SettingMenuTab
    settingMenuSaveMode: SaveMode
}

const initialState: SettingMenuState = {
    isSettingMenuActive: false,
    settingMenuDisplayMode: SettingMenuTab.Local,
    settingMenuSaveMode: "ID",
}

const SettingMenuSlice = createSlice({
    name: 'settingMenu',
    initialState,
    reducers: {
        openSettingMenu(state, action: PayloadAction<SettingMenuTab | undefined>) {
            state.isSettingMenuActive = true
            if (action.payload) state.settingMenuDisplayMode = action.payload
        },
        closeSettingMenu(state) {
            state.isSettingMenuActive = false
        },
        setSettingDisplayMode(state, action: PayloadAction<SettingMenuTab>) {
            state.settingMenuDisplayMode = action.payload
        },
        setSettingMenuSaveMode(state, action: PayloadAction<SaveMode>) {
            state.settingMenuSaveMode = action.payload
        },
    },
})

export const {
    openSettingMenu,
    closeSettingMenu,
    setSettingDisplayMode,
    setSettingMenuSaveMode,
} = SettingMenuSlice.actions

export const SettingMenuReducer = SettingMenuSlice.reducer
