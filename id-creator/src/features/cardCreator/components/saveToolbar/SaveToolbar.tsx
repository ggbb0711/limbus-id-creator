'use client'
import { KeyboardEvent, ReactElement, useEffect, useId, useState } from "react"
import uuid from "react-uuid"
import { z } from "zod"
import ArrowDownIcon from "assets/icons/ArrowDownIcon"
import ArrowUpIcon from "assets/icons/ArrowUpIcon"
import CloudIcon from "assets/icons/CloudIcon"
import DeviceIcon from "assets/icons/DeviceIcon"
import DownloadIcon from "assets/icons/DownloadIcon"
import EditIcon from "assets/icons/EditIcon"
import SaveIcon from "assets/icons/SaveIcon"
import SettingIcon from "assets/icons/SettingIcon"
import { SAVE_NAME_MAX_LENGTH, SaveLocation } from "features/cardCreator/constants"
import { useCardDomRef } from "features/cardCreator/contexts/CardDomRefContext"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { SettingMenuTab, openSettingMenu } from "features/cardCreator/stores/SettingMenuSlice"
import { requestRename, requestSave, waitForCapture } from "features/cardCreator/utils/save/runCloudSave"
import SaveNameDialog from "features/cardCreator/components/settingMenu/SaveNameDialog"
import DownloadImg from "features/cardCreator/utils/image/DownloadImg"
import { useAddAlert } from "hooks/useAddAlert"
import { useAuth } from "hooks/useAuth"
import { useHydrated } from "hooks/useHydrated"
import { useLoginMenu } from "hooks/useLoginMenu"
import { useAppDispatch, useAppSelector } from "stores/AppStore"
import { reportError } from "utils/reportError"
import { readJSON, writeJSON } from "utils/storage"
import "./SaveToolbar.css"

const COLLAPSED_KEY = "saveToolbarCollapsed"
const isDialogOpen = () => Array.from(document.querySelectorAll('[aria-modal="true"]')).some(dialog => !dialog.closest("[inert]"))

const LocationIcon = ({ location }: { location: SaveLocation }) => location === SaveLocation.Cloud
    ? <CloudIcon width="15px" height="15px"/>
    : <DeviceIcon width="15px" height="15px"/>

const locationKey = (cardType: string) => `saveLocation.${cardType}`
const MOBILE_QUERY = "(max-width: 900px)"
const LOCATION_LABELS: Record<SaveLocation, string> = { [SaveLocation.Cloud]: "CLOUD", [SaveLocation.Local]: "LOCAL" }

function RenameInput({ initialName, onDone }: { initialName: string, onDone: (name: string | null) => void }): ReactElement {
    const [name, setName] = useState(initialName)
    const commit = () => onDone(name.trim() && name.trim() !== initialName ? name.trim() : null)
    function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Enter") commit()
        if (event.key === "Escape") onDone(null)
    }
    return <input className="save-toolbar-rename" aria-label="Save name" autoFocus maxLength={SAVE_NAME_MAX_LENGTH} value={name}
        onChange={event => setName(event.target.value)} onKeyDown={onKeyDown} onBlur={commit}/>
}

export default function SaveToolbar(): ReactElement {
    const editor = useCardEditor()
    const dispatch = useAppDispatch()
    const addAlert = useAddAlert()
    const domRef = useCardDomRef()
    const menuId = useId()
    const { user } = useAuth()
    const { openLoginMenu } = useLoginMenu()
    const location = useAppSelector(editor.selectSaveLocation)
    const activeSave = useAppSelector(state => editor.selectActiveSave(state, location))
    const isUnsaved = useAppSelector(state => editor.selectIsUnsaved(state, location))
    const isHydrated = useHydrated()
    const [chosenCollapsed, setChosenCollapsed] = useState<boolean | null>(null)
    const collapsed = chosenCollapsed ?? (isHydrated && readJSON(COLLAPSED_KEY, z.boolean(), window.matchMedia?.(MOBILE_QUERY).matches ?? false))
    const [menuOpen, setMenuOpen] = useState(false)
    const [renaming, setRenaming] = useState(false)
    const [nameDialogOpen, setNameDialogOpen] = useState(false)
    const [downloading, setDownloading] = useState(false)

    useEffect(() => {
        const stored = readJSON(locationKey(editor.kind), z.enum(SaveLocation).nullable(), null)
        if (stored) dispatch(editor.setSaveLocation(stored))
    }, [dispatch, editor])

    function changeCollapsed(next: boolean) {
        setChosenCollapsed(next)
        writeJSON(COLLAPSED_KEY, next)
    }

    function chooseLocation(next: SaveLocation) {
        if (next === SaveLocation.Cloud && !user) {
            openLoginMenu()
            return
        }
        writeJSON(locationKey(editor.kind), next)
        dispatch(editor.setSaveLocation(next))
    }

    function openSaves() {
        dispatch(openSettingMenu(location === SaveLocation.Cloud ? SettingMenuTab.Cloud : SettingMenuTab.Local))
    }

    function save() {
        setMenuOpen(false)
        if (!activeSave) {
            setNameDialogOpen(true)
            return
        }
        dispatch(requestSave({ editor, location, saveId: activeSave.id, name: activeSave.name, isNew: false }))
    }

    function saveAsNew() {
        setMenuOpen(false)
        setNameDialogOpen(true)
    }

    function finishRename(name: string | null) {
        setRenaming(false)
        if (name && activeSave) dispatch(requestRename({ editor, location, saveId: activeSave.id, name }))
    }

    async function download() {
        if (downloading || !domRef.current) return
        setDownloading(true)
        try {
            await waitForCapture()
            const { default: TurnRefToImg } = await import("features/cardCreator/utils/image/TurnRefToImg")
            DownloadImg(await TurnRefToImg(domRef), "Custom")
            addAlert("Success", "Download started")
        } catch (error) {
            reportError(error, { context: "downloadCard" })
            addAlert("Failure", "ERROR: Missing asset detected. Please look for and update the missing asset.")
        } finally {
            setDownloading(false)
        }
    }

    useEffect(() => {
        function onKeyDown(event: globalThis.KeyboardEvent) {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return
            event.preventDefault()
            if (nameDialogOpen || renaming || isDialogOpen()) return
            if (event.shiftKey) saveAsNew()
            else save()
        }
        window.addEventListener("keydown", onKeyDown)
        return () => window.removeEventListener("keydown", onKeyDown)
    })

    const displayName = activeSave?.name ?? "Untitled card"
    const nameDialog = <SaveNameDialog open={nameDialogOpen} title="Name the new save" submitLabel="Create"
        initialName={activeSave ? `${activeSave.name} (copy)` : "New save file"}
        onSubmit={name => dispatch(requestSave({ editor, location, saveId: uuid(), name, isNew: true }))}
        onClose={() => setNameDialogOpen(false)}/>

    if (collapsed) return <>
        {nameDialog}
        <div className="save-toolbar-collapsed">
            <button type="button" className="save-toolbar-tab" aria-label={`Show toolbar, ${LOCATION_LABELS[location]}, ${displayName}${isUnsaved ? ", unsaved" : ""}`} onClick={() => changeCollapsed(false)}>
                <LocationIcon location={location}/>
                <span className="save-toolbar-name-text">{displayName}</span>
                {isUnsaved && <span className="save-toolbar-unsaved-dot" aria-hidden="true"/>}
                <ArrowDownIcon/>
            </button>
        </div>
    </>

    return <>
        {nameDialog}
        <div className="save-toolbar" role="toolbar" aria-label="Save">
            <div className="save-toolbar-left">
                <div className="save-toolbar-switch" role="radiogroup" aria-label="Save to">
                    {Object.values(SaveLocation).map(option =>
                        <button key={option} type="button" role="radio" aria-checked={location === option} aria-label={LOCATION_LABELS[option]}
                            className={location === option ? "active" : ""} onClick={() => chooseLocation(option)}>
                            <LocationIcon location={option}/>
                            <span className="save-toolbar-label">{LOCATION_LABELS[option]}</span>
                        </button>)}
                </div>
                <div className="save-toolbar-name">
                    {renaming && activeSave
                        ? <RenameInput initialName={activeSave.name} onDone={finishRename}/>
                        : <button type="button" className="save-toolbar-name-button" title={`Open ${location.toLowerCase()} saves`}
                            onClick={openSaves}>
                            <span className="save-toolbar-name-text">{displayName}</span>
                        </button>}
                    {activeSave && !renaming && <button type="button" className="save-toolbar-pencil" aria-label="Rename save" onClick={() => setRenaming(true)}>
                        <EditIcon/>
                    </button>}
                    {isUnsaved && <span className="save-toolbar-unsaved" role="status"><span className="save-toolbar-unsaved-dot" aria-hidden="true"/>Unsaved</span>}
                </div>
            </div>
            <div className="save-toolbar-right">
                <div className="save-toolbar-split">
                    <button type="button" aria-label="Save" onClick={save}>
                        <SaveIcon width="15px" height="15px"/><span className="save-toolbar-label">Save</span>
                    </button>
                    <button type="button" className="save-toolbar-split-arrow" aria-label="More save options" aria-haspopup="menu"
                        aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(open => !open)}>
                        <ArrowDownIcon/>
                    </button>
                    {menuOpen && <div className="save-toolbar-menu" id={menuId} role="menu">
                        <button type="button" role="menuitem" onClick={save}>Save <kbd>Ctrl+S</kbd></button>
                        <button type="button" role="menuitem" onClick={saveAsNew}>Save as new <kbd>Ctrl+Shift+S</kbd></button>
                        {activeSave && <button type="button" role="menuitem" className="save-toolbar-menu-rename"
                            onClick={() => { setMenuOpen(false); setRenaming(true) }}>Rename</button>}
                    </div>}
                </div>
                <button type="button" aria-label="Settings" onClick={openSaves}>
                    <SettingIcon width="15px" height="15px"/><span className="save-toolbar-label">Settings</span>
                </button>
                <button type="button" aria-label="Download" aria-busy={downloading} disabled={downloading} onClick={download}>
                    <DownloadIcon width="15px" height="15px"/><span className="save-toolbar-label">{downloading ? "Downloading..." : "Download"}</span>
                </button>
                <button type="button" aria-label="Collapse toolbar" onClick={() => changeCollapsed(true)}>
                    <ArrowUpIcon/>
                </button>
            </div>
        </div>
    </>
}
