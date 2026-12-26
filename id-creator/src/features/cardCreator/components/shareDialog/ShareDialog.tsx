'use client'
import { ReactElement, useId, useState } from "react"
import { useRouter } from "next/navigation"
import getApiErrorMessage from "api/getApiErrorMessage"
import BusyButton from "components/ui/busyButton/BusyButton"
import PopUpMenu from "components/ui/popUpMenu/PopUpMenu"
import { useGetSaveSummaryQuery, useShareSaveMutation, useUnshareSaveMutation } from "features/cardCreator/api/SaveInfoApi"
import { SaveLocation, SaveMode } from "features/cardCreator/constants"
import { useCardEditor } from "features/cardCreator/editors/CardEditorContext"
import { ensureCloudSave } from "features/cardCreator/utils/save/runCloudSave"
import { useAddAlert } from "hooks/useAddAlert"
import { useAppDispatch, useAppSelector } from "stores/AppStore"
import { copyToClipboard } from "utils/copyToClipboard"
import { absoluteShareUrl } from "utils/postUrl"
import { reportError } from "utils/reportError"
import "./ShareDialog.css"

enum ShareAction { Copy, Save, NewLink, TurnOff, Post }

const POST_TYPES: Record<SaveMode, "Identity" | "Ego"> = { ID: "Identity", EGO: "Ego" }

type LinkChange = ShareAction.NewLink | ShareAction.TurnOff

const CONFIRM_TEXT: Record<LinkChange, { message: string, label: string }> = {
    [ShareAction.NewLink]: { message: "Make a new link? The current link stops working.", label: "Make new link" },
    [ShareAction.TurnOff]: { message: "Turn the link off? People who open it will see not found.", label: "Turn off" },
}

export default function ShareDialog({ onClose }: { onClose: () => void }): ReactElement {
    const editor = useCardEditor()
    const dispatch = useAppDispatch()
    const addAlert = useAddAlert()
    const router = useRouter()
    const linkId = useId()
    const cloudSave = useAppSelector(state => editor.selectActiveSave(state, SaveLocation.Cloud))
    const isUnsaved = useAppSelector(state => editor.selectIsUnsaved(state, SaveLocation.Cloud))
    const cardName = useAppSelector(state => editor.selectInfo(state).name)
    const openPageId = useAppSelector(state => editor.selectOpenPage(state).id)
    const { data: summary } = useGetSaveSummaryQuery({ saveId: cloudSave?.id ?? "", saveMode: editor.saveMode }, { skip: !cloudSave })
    const [shareSave] = useShareSaveMutation()
    const [unshareSave] = useUnshareSaveMutation()
    const [busy, setBusy] = useState<ShareAction | null>(null)
    const [confirming, setConfirming] = useState<LinkChange | null>(null)
    const [copied, setCopied] = useState(false)

    const shareCode = cloudSave ? summary?.shareCode : null
    const link = shareCode ? absoluteShareUrl({ shareCode, shareSlug: summary?.shareSlug }) : ""

    async function run(action: ShareAction, work: (saveId: string) => Promise<void>) {
        if (busy !== null) return
        setBusy(action)
        setConfirming(null)
        try {
            const saved = await dispatch(ensureCloudSave(editor))
            if (!saved) {
                addAlert("Failure", "Save the card to the cloud first, then try again")
                return
            }
            await work(saved.id)
        } catch (error) {
            reportError(error, { context: "shareCard" })
            addAlert("Failure", getApiErrorMessage(error))
        } finally {
            setBusy(null)
        }
    }

    async function copy(url: string) {
        const result = await copyToClipboard(url)
        setCopied(result.ok)
        addAlert("Success", result.ok ? "Link copied" : "Link ready. Press Copy to copy it.")
    }

    async function share(saveId: string, newCode = false) {
        const shared = await shareSave({ saveMode: editor.saveMode, saveId, newCode }).unwrap()
        if (!shared.shareCode) throw new Error("The server did not return a share code")
        return absoluteShareUrl({ shareCode: shared.shareCode, shareSlug: shared.shareSlug })
    }

    function copyLink() {
        if (link) return void copy(link)
        void run(ShareAction.Copy, async saveId => copy(await share(saveId)))
    }

    function confirm(action: LinkChange) {
        if (action === ShareAction.NewLink) {
            void run(action, async saveId => {
                await share(saveId, true)
                setCopied(false)
                addAlert("Success", "New link made. The old link no longer works.")
            })
        } else {
            void run(action, async saveId => {
                await unshareSave({ saveMode: editor.saveMode, saveId }).unwrap()
                setCopied(false)
                addAlert("Success", "Link turned off")
            })
        }
    }

    function postToForum() {
        void run(ShareAction.Post, async saveId => {
            onClose()
            router.push(`/new-post?${new URLSearchParams({ save: saveId, type: POST_TYPES[editor.saveMode], page: openPageId })}`)
        })
    }

    const title = cloudSave?.name || cardName || "this card"
    return <PopUpMenu label={`Share ${title}`} onClose={onClose}>
        <div className="share-dialog">
            <h2 className="share-dialog-title">Share {title}</h2>
            <div className="share-dialog-section">
                <label htmlFor={linkId}>Share link</label>
                <div className="share-dialog-link-row">
                    <input id={linkId} className="input share-dialog-link" readOnly value={link} placeholder="No link yet"
                        onFocus={event => event.currentTarget.select()}/>
                    <BusyButton busy={busy === ShareAction.Copy} busyText="Creating..." onClick={copyLink}>
                        {link ? (copied ? "Copied" : "Copy") : "Create and copy"}
                    </BusyButton>
                </div>
                <p className="share-dialog-hint">{link
                    ? "Anyone with the link sees the card as it was last saved to the cloud. It is not listed on the forum."
                    : "Saves the card to the cloud first."}</p>
            </div>
            {link && isUnsaved && <div className="share-dialog-update">
                <span className="share-dialog-update-text">You have unsaved changes. The link shows the last cloud save.</span>
                <BusyButton busy={busy === ShareAction.Save} busyText="Saving..." onClick={() => void run(ShareAction.Save, async () => {})}>Save now</BusyButton>
            </div>}
            {link && (confirming !== null
                ? <div className="share-dialog-update" role="group" aria-label="Confirm">
                    <span className="share-dialog-update-text">{CONFIRM_TEXT[confirming].message}</span>
                    <div className="share-dialog-update-buttons">
                        <button type="button" className="main-button" onClick={() => confirm(confirming)}>{CONFIRM_TEXT[confirming].label}</button>
                        <button type="button" className="main-button" onClick={() => setConfirming(null)}>Cancel</button>
                    </div>
                </div>
                : <div className="share-dialog-update-buttons">
                    <BusyButton busy={busy === ShareAction.NewLink} busyText="Making..." onClick={() => setConfirming(ShareAction.NewLink)}>New link</BusyButton>
                    <BusyButton busy={busy === ShareAction.TurnOff} busyText="Turning off..." onClick={() => setConfirming(ShareAction.TurnOff)}>Turn off link</BusyButton>
                </div>)}
            <div className="share-dialog-forum">
                <span>Want it on the forum? Make a post with this save already chosen.</span>
                <BusyButton busy={busy === ShareAction.Post} busyText="Saving..." onClick={postToForum}>Post to forum</BusyButton>
            </div>
        </div>
    </PopUpMenu>
}
