'use client'
import { ChangeEvent, KeyboardEvent, ReactElement, useEffect, useId, useRef, useState } from "react"
import { useStore } from "react-redux"
import uuid from "react-uuid"
import { z } from "zod"
import ArrowDownIcon from "assets/icons/ArrowDownIcon"
import ArrowUpIcon from "assets/icons/ArrowUpIcon"
import PanelIcon from "assets/icons/PanelIcon"
import CloudIcon from "assets/icons/CloudIcon"
import DeviceIcon from "assets/icons/DeviceIcon"
import DownloadIcon from "assets/icons/DownloadIcon"
import EditIcon from "assets/icons/EditIcon"
import SaveIcon from "assets/icons/SaveIcon"
import SettingIcon from "assets/icons/SettingIcon"
import ShareIcon from "assets/icons/ShareIcon"
import UploadFileIcon from "assets/icons/UploadFileIcon"
import ConfirmDialog from "components/ui/confirmDialog/ConfirmDialog"
import { appConfig } from "config/env.client"
import { CARD_FILE_EXTENSION, SAVE_NAME_MAX_LENGTH, SaveLocation } from "features/cardCreator/constants"
import { useCardDomRef } from "features/cardCreator/contexts/CardDomRefContext"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { SettingMenuTab, openSettingMenu } from "features/cardCreator/stores/SettingMenuSlice"
import { CardFileError, cardFileName, parseCardFile, serializeCardFile } from "features/cardCreator/utils/save/cardFile"
import { requestRename, requestSave, waitForCapture } from "features/cardCreator/utils/save/runCloudSave"
import SaveNameDialog from "features/cardCreator/components/settingMenu/SaveNameDialog"
import ShareDialog from "features/cardCreator/components/shareDialog/ShareDialog"
import DownloadImg from "features/cardCreator/utils/image/DownloadImg"
import { useAddAlert } from "hooks/useAddAlert"
import { useAuth } from "hooks/useAuth"
import { useClickOutside } from "hooks/useClickOutside"
import { useHydrated } from "hooks/useHydrated"
import { useLoginMenu } from "hooks/useLoginMenu"
import { RootState, useAppDispatch, useAppSelector } from "stores/AppStore"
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
const CARD_FILE_ERRORS: Record<CardFileError, string> = {
    [CardFileError.InvalidJson]: "This file is not a card file.",
    [CardFileError.NotACardFile]: "This file is not a card exported from this site.",
    [CardFileError.WrongCardType]: "This file holds a different card type. Open it in the other creator.",
}

export interface PanelToggles {
    leftOpen: boolean
    rightOpen: boolean
    toggleLeft: () => void
    toggleRight: () => void
}

interface PendingImport {
    card: Record<string, unknown>
    fileName: string
}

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

export interface PageDownloads {
    pages: readonly { id: string, name: string }[]
    renderPage: (pageId: string) => Promise<string>
}

const SCREEN_EDGE = 8

function keepOnScreen(menu: HTMLDivElement | null) {
    if (!menu) return
    menu.style.transform = ""
    const { left, right } = menu.getBoundingClientRect()
    const shift = left < SCREEN_EDGE ? SCREEN_EDGE - left : Math.min(0, window.innerWidth - SCREEN_EDGE - right)
    if (shift) menu.style.transform = `translateX(${shift}px)`
}

export default function SaveToolbar({ panels, downloads }: { panels?: PanelToggles, downloads?: PageDownloads }): ReactElement {
    const editor = useCardEditor()
    const dispatch = useAppDispatch()
    const addAlert = useAddAlert()
    const domRef = useCardDomRef()
    const menuId = useId()
    const fileMenuId = useId()
    const store = useStore<RootState>()
    const fileInputRef = useRef<HTMLInputElement>(null)
    const { user } = useAuth()
    const { openLoginMenu } = useLoginMenu()
    const location = useAppSelector(editor.selectSaveLocation)
    const activeSave = useAppSelector(state => editor.selectActiveSave(state, location))
    const isUnsaved = useAppSelector(state => editor.selectIsUnsaved(state, location))
    const isHydrated = useHydrated()
    const [chosenCollapsed, setChosenCollapsed] = useState<boolean | null>(null)
    const collapsed = chosenCollapsed ?? (isHydrated && readJSON(COLLAPSED_KEY, z.boolean(), window.matchMedia?.(MOBILE_QUERY).matches ?? false))
    const [menuOpen, setMenuOpen] = useState(false)
    const saveArrowRef = useRef<HTMLButtonElement>(null)
    const saveSplitRef = useRef<HTMLDivElement>(null)
    const fileSplitRef = useRef<HTMLDivElement>(null)
    const downloadSplitRef = useRef<HTMLDivElement>(null)
    const [renaming, setRenaming] = useState(false)
    const [nameDialogOpen, setNameDialogOpen] = useState(false)
    const [downloading, setDownloading] = useState(false)
    const [fileMenuOpen, setFileMenuOpen] = useState(false)
    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false)
    const downloadMenuId = useId()
    const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
    const [shareOpen, setShareOpen] = useState(false)
    useClickOutside([saveSplitRef], menuOpen, () => setMenuOpen(false))
    useClickOutside([fileSplitRef], fileMenuOpen, () => setFileMenuOpen(false))
    useClickOutside([downloadSplitRef], downloadMenuOpen, () => setDownloadMenuOpen(false))

    useEffect(() => {
        const stored = readJSON(locationKey(editor.type), z.enum(SaveLocation).nullable(), null)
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
        writeJSON(locationKey(editor.type), next)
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

    function openShare() {
        if (!user) {
            openLoginMenu()
            return
        }
        setShareOpen(true)
    }

    function pressSaveButton() {
        const arrow = saveArrowRef.current
        if (arrow && getComputedStyle(arrow).display === "none") setMenuOpen(open => !open)
        else save()
    }

    function saveAsNew() {
        setMenuOpen(false)
        setNameDialogOpen(true)
    }

    function finishRename(name: string | null) {
        setRenaming(false)
        if (name && activeSave) dispatch(requestRename({ editor, location, saveId: activeSave.id, name }))
    }

    async function download(allPages = false) {
        setDownloadMenuOpen(false)
        if (downloading || !domRef.current) return
        setDownloading(true)
        try {
            await waitForCapture()
            if (allPages && downloads) {
                for (const page of downloads.pages) DownloadImg(await downloads.renderPage(page.id), `Custom - ${page.name}`)
            } else {
                const { default: TurnRefToImg } = await import("features/cardCreator/utils/image/TurnRefToImg")
                DownloadImg(await TurnRefToImg(domRef), "Custom")
            }
            addAlert("Success", "Download started")
        } catch (error) {
            reportError(error, { context: "downloadCard" })
            addAlert("Failure", "ERROR: Missing asset detected. Please look for and update the missing asset.")
        } finally {
            setDownloading(false)
        }
    }

    function exportCard() {
        setFileMenuOpen(false)
        const blob = new Blob([serializeCardFile(editor.selectInfo(store.getState()), editor.type)], { type: "application/json" })
        const url = URL.createObjectURL(blob)
        DownloadImg(url, cardFileName(activeSave?.name, editor.type))
        setTimeout(() => URL.revokeObjectURL(url))
        addAlert("Success", "Card exported")
    }

    function chooseImportFile() {
        setFileMenuOpen(false)
        fileInputRef.current?.click()
    }

    async function importFile(event: ChangeEvent<HTMLInputElement>) {
        const input = event.currentTarget
        const file = input.files?.[0]
        input.value = ""
        if (!file) return
        if (file.size > appConfig.limits.card.importMaxBytes) {
            addAlert("Failure", "This file is too large to be a card file.")
            return
        }
        try {
            const result = parseCardFile(await file.text(), editor.type)
            if (!result.ok) {
                addAlert("Failure", CARD_FILE_ERRORS[result.error])
                return
            }
            setPendingImport({ card: result.card, fileName: file.name })
        } catch (error) {
            reportError(error, { context: "importCard" })
            addAlert("Failure", "Could not read the file")
        }
    }

    function confirmImport() {
        if (!pendingImport) return
        dispatch(editor.reset())
        dispatch(editor.load(pendingImport.card))
        setPendingImport(null)
        addAlert("Success", "Card imported")
    }

    useEffect(() => {
        function onKeyDown(event: globalThis.KeyboardEvent) {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return
            event.preventDefault()
            if (nameDialogOpen || renaming || shareOpen || isDialogOpen()) return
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
    const importDialog = pendingImport && <ConfirmDialog message={`Replace the current card with "${pendingImport.fileName}"?`}
        details={["Unsaved changes to the current card will be lost."]}
        onConfirm={confirmImport} onCancel={() => setPendingImport(null)}/>
    const fileInput = <input ref={fileInputRef} type="file" accept={`${CARD_FILE_EXTENSION},application/json`} hidden
        aria-label="Import card file" onChange={importFile}/>

    if (collapsed) return <>
        {nameDialog}
        {importDialog}
        {fileInput}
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
        {importDialog}
        {fileInput}
        {shareOpen && <ShareDialog onClose={() => setShareOpen(false)}/>}
        <div className="save-toolbar" role="toolbar" aria-label="Save">
            <div className="save-toolbar-left">
                {panels && <button type="button" className="save-toolbar-panel-toggle" aria-label="Editor panel" aria-pressed={panels.leftOpen} onClick={panels.toggleLeft}>
                    <PanelIcon side="left"/>
                </button>}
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
                <div ref={saveSplitRef} className="save-toolbar-split save-toolbar-save">
                    <button type="button" aria-label="Save" onClick={pressSaveButton}>
                        <SaveIcon width="15px" height="15px"/><span className="save-toolbar-label">Save</span>
                    </button>
                    <button ref={saveArrowRef} type="button" className="save-toolbar-split-arrow" aria-label="More save options" aria-haspopup="menu"
                        aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen(open => !open)}>
                        <ArrowDownIcon/>
                    </button>
                    {menuOpen && <div ref={keepOnScreen} className="save-toolbar-menu" id={menuId} role="menu">
                        <button type="button" role="menuitem" onClick={save}>Save <kbd>Ctrl+S</kbd></button>
                        <button type="button" role="menuitem" onClick={saveAsNew}>Save as new <kbd>Ctrl+Shift+S</kbd></button>
                        {activeSave && <button type="button" role="menuitem" className="save-toolbar-menu-rename"
                            onClick={() => { setMenuOpen(false); setRenaming(true) }}>Rename</button>}
                    </div>}
                </div>
                <button type="button" aria-label="Share" aria-haspopup="dialog" onClick={openShare}>
                    <ShareIcon width="15px" height="15px"/><span className="save-toolbar-label">Share</span>
                </button>
                <button type="button" aria-label="Settings" onClick={openSaves}>
                    <SettingIcon width="15px" height="15px"/><span className="save-toolbar-label">Settings</span>
                </button>
                <div ref={fileSplitRef} className="save-toolbar-split">
                    <button type="button" aria-label="Card file" aria-haspopup="menu" aria-expanded={fileMenuOpen} aria-controls={fileMenuId}
                        onClick={() => setFileMenuOpen(open => !open)}>
                        <UploadFileIcon width="15" height="15"/><span className="save-toolbar-label">File</span><span className="save-toolbar-caret" aria-hidden="true"><ArrowDownIcon/></span>
                    </button>
                    {fileMenuOpen && <div ref={keepOnScreen} className="save-toolbar-menu" id={fileMenuId} role="menu">
                        <button type="button" role="menuitem" onClick={exportCard}>Export card <kbd>{CARD_FILE_EXTENSION}</kbd></button>
                        <button type="button" role="menuitem" onClick={chooseImportFile}>Import card <kbd>{CARD_FILE_EXTENSION}</kbd></button>
                    </div>}
                </div>
                {downloads && downloads.pages.length > 1
                    ? <div ref={downloadSplitRef} className="save-toolbar-split">
                        <button type="button" aria-label="Download" aria-busy={downloading} disabled={downloading} aria-haspopup="menu"
                            aria-expanded={downloadMenuOpen} aria-controls={downloadMenuId} onClick={() => setDownloadMenuOpen(open => !open)}>
                            <DownloadIcon width="15px" height="15px"/><span className="save-toolbar-label">{downloading ? "Downloading..." : "Download"}</span><span className="save-toolbar-caret" aria-hidden="true"><ArrowDownIcon/></span>
                        </button>
                        {downloadMenuOpen && <div ref={keepOnScreen} className="save-toolbar-menu" id={downloadMenuId} role="menu">
                            <button type="button" role="menuitem" onClick={() => download()}>This page</button>
                            <button type="button" role="menuitem" onClick={() => download(true)}>All pages <kbd>{downloads.pages.length}</kbd></button>
                        </div>}
                    </div>
                    : <button type="button" aria-label="Download" aria-busy={downloading} disabled={downloading} onClick={() => download()}>
                        <DownloadIcon width="15px" height="15px"/><span className="save-toolbar-label">{downloading ? "Downloading..." : "Download"}</span>
                    </button>}
                {panels && <button type="button" className="save-toolbar-panel-toggle" aria-label="Skill panel" aria-pressed={panels.rightOpen} onClick={panels.toggleRight}>
                    <PanelIcon side="right"/>
                </button>}
                <button type="button" aria-label="Collapse toolbar" onClick={() => changeCollapsed(true)}>
                    <ArrowUpIcon/>
                </button>
            </div>
        </div>
    </>
}
