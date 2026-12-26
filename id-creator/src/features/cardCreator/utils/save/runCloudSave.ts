import { nanoid } from "@reduxjs/toolkit"
import uuid from "react-uuid"
import { appConfig } from "config/env.client"
import getApiErrorMessage, { getApiErrorCode } from "api/getApiErrorMessage"
import { ErrorCode } from "api/errorCodes"
import { UploadApi } from "api/UploadApi"
import { SaveInfoApi } from "features/cardCreator/api/SaveInfoApi"
import { SAVE_NAME_MAX_LENGTH, SaveLocation, SaveMode } from "features/cardCreator/constants"
import { CardEditorDefinition } from "features/cardCreator/editors/CardEditorDefinition"
import { CardInfo } from "features/cardCreator/types/CardInfo"
import { ISaveFile } from "features/cardCreator/types/ISaveFile"
import {
    SaveJob, SaveJobStatus, SaveJobType, captureStarted, commitStarted, forceJob, isJobRunning,
    jobFailed, jobFinished, queueJob, removeJob, retryJob, uploadProgressed, uploadStarted,
} from "features/cardCreator/stores/SaveJobSlice"
import { createSaveFile } from "features/cardCreator/utils/save/createSaveFile"
import { hashCard } from "features/cardCreator/utils/save/hashCard"
import { savesTable } from "features/cardCreator/utils/save/indexDB"
import { PagePreview, prepareCloudSave, previewKey } from "features/cardCreator/utils/save/prepareCloudSave"
import { pagePreviewHash } from "features/cardCreator/utils/card/pages"
import { safeDb } from "features/cardCreator/utils/save/safeDb"
import { showAlert } from "stores/slices/AlertSlice"
import type { AppDispatch, RootState } from "stores/AppStore"
import { ImageUploadError, UploadedImage } from "utils/image/uploadImages"
import { reportError } from "utils/reportError"

type AppThunk<R = void> = (dispatch: AppDispatch, getState: () => RootState) => R

interface JobContext {
    editor: CardEditorDefinition
    previews?: PagePreview[]
    uploaded: Record<string, UploadedImage>
    prepared?: ISaveFile<CardInfo>
}

export interface SaveTargetRequest {
    editor: CardEditorDefinition
    location: SaveLocation
    saveId: string
    name: string
}

export interface SaveRequest extends SaveTargetRequest {
    isNew: boolean
}

export const EDITOR_CLOSED_MESSAGE = "Open the editor of this card to finish saving it."
export const CARD_CHANGED_MESSAGE = "Another card was loaded before this save started. Save again to save the card you have open."
const SAVE_CONFLICT = "SAVE_CONFLICT" satisfies ErrorCode
const IMAGE_NOT_UPLOADED = "IMAGE_NOT_UPLOADED" satisfies ErrorCode
const OWN_MESSAGES = [EDITOR_CLOSED_MESSAGE, CARD_CHANGED_MESSAGE]

const contexts = new Map<string, JobContext>()
export type RenderPage = (pageId: string) => Promise<Blob>

let captureTarget: { mode: SaveMode, renderPage: RenderPage } | null = null
let captureInFlight: Promise<unknown> | null = null
let previewCache: Record<string, UploadedImage> = {}

export const clearPreviewCache = () => { previewCache = {} }

export function registerCaptureTarget(mode: SaveMode, renderPage: RenderPage): () => void {
    const target = { mode, renderPage }
    captureTarget = target
    return () => { if (captureTarget === target) captureTarget = null }
}

export const waitForCapture = (): Promise<unknown> => (captureInFlight ?? Promise.resolve()).catch(() => undefined)


function pruneContexts(getState: () => RootState) {
    const ids = new Set(getState().saveJobs.jobs.map(job => job.id))
    contexts.forEach((_, id) => { if (!ids.has(id)) contexts.delete(id) })
}

async function capture(job: SaveJob, context: JobContext, dispatch: AppDispatch, getState: () => RootState): Promise<CardInfo> {
    dispatch(captureStarted(job.id))
    const target = captureTarget
    if (!target || target.mode !== job.mode) throw new Error(EDITOR_CLOSED_MESSAGE)
    if (context.editor.selectLoadId(getState()) !== job.loadId) throw new Error(CARD_CHANGED_MESSAGE)
    const snapshot = context.editor.selectInfo(getState())
    const rendering = (async () => {
        const previews: PagePreview[] = []
        for (const page of snapshot.pages) {
            const hash = pagePreviewHash(snapshot, page)
            previews.push(previewCache[previewKey(hash)] ? { pageId: page.id, hash } : { pageId: page.id, hash, blob: await target.renderPage(page.id) })
        }
        return previews
    })()
    captureInFlight = rendering
    try {
        context.previews = await rendering
    } finally {
        if (captureInFlight === rendering) captureInFlight = null
    }
    context.uploaded = Object.fromEntries(context.previews.flatMap(preview => previewCache[previewKey(preview.hash)] ? [[previewKey(preview.hash), previewCache[previewKey(preview.hash)]]] : []))
    context.prepared = undefined
    return snapshot
}

async function runSaveJob(job: SaveJob, context: JobContext, dispatch: AppDispatch, getState: () => RootState) {
    const snapshot = job.snapshot && context.previews ? job.snapshot : await capture(job, context, dispatch, getState)
    dispatch(uploadStarted({ id: job.id, snapshot }))
    context.prepared ??= await prepareCloudSave(
        { ...createSaveFile(snapshot, job.name), id: job.saveId },
        context.previews ?? [],
        items => dispatch(UploadApi.endpoints.createUploads.initiate(items)).unwrap(),
        { uploadCache: context.uploaded, onProgress: (done, total) => dispatch(uploadProgressed({ id: job.id, done, total })) },
    )
    Object.entries(context.uploaded).forEach(([key, image]) => { if (key.startsWith(previewKey(""))) previewCache[key] = image })
    dispatch(commitStarted(job.id))
    const userId = getState().auth.user?.id
    const active = context.editor.selectActiveSave(getState(), SaveLocation.Cloud)
    const isActive = active?.id === job.saveId
    const name = isActive ? active.name : job.name
    const save = { ...context.prepared, name }
    const saved = job.type === SaveJobType.Create
        ? await dispatch(SaveInfoApi.endpoints.createSave.initiate({ saveMode: job.mode, save })).unwrap()
        : await dispatch(SaveInfoApi.endpoints.updateSave.initiate({ saveMode: job.mode, save, expectedSaveTime: !job.force && isActive ? active.saveTime : undefined })).unwrap()
    const current = context.editor.selectActiveSave(getState(), SaveLocation.Cloud)
    if (context.editor.selectLoadId(getState()) === job.loadId) {
        dispatch(context.editor.markSaved({
            location: SaveLocation.Cloud,
            save: { id: job.saveId, name, saveTime: saved.saveTime, userId },
            savedHash: hashCard(snapshot),
        }))
    } else if (current?.id === job.saveId) {
        dispatch(context.editor.markSaved({ location: SaveLocation.Cloud, save: { ...current, saveTime: saved.saveTime }, savedHash: current.savedHash }))
    }
    dispatch(showAlert("Success", "Saved"))
}

async function runRenameJob(job: SaveJob, context: JobContext, dispatch: AppDispatch) {
    dispatch(commitStarted(job.id))
    await dispatch(SaveInfoApi.endpoints.renameSave.initiate({ saveMode: job.mode, saveId: job.saveId, name: job.name })).unwrap()
    dispatch(context.editor.renameActiveSave({ location: SaveLocation.Cloud, id: job.saveId, name: job.name }))
    dispatch(showAlert("Success", "Renamed"))
}

async function runJob(job: SaveJob, dispatch: AppDispatch, getState: () => RootState) {
    const context = contexts.get(job.id)
    if (!context) {
        dispatch(removeJob(job.id))
        return
    }
    try {
        if (job.type === SaveJobType.Rename) await runRenameJob(job, context, dispatch)
        else await runSaveJob(job, context, dispatch, getState)
        if (getState().saveJobs.jobs.find(other => other.id === job.id)?.rerun) {
            context.previews = undefined
            context.prepared = undefined
        }
        dispatch(jobFinished(job.id))
        pruneContexts(getState)
    } catch (error) {
        if (getApiErrorCode(error) === IMAGE_NOT_UPLOADED) {
            clearPreviewCache()
            context.uploaded = {}
            if (context.previews?.some(preview => !preview.blob)) context.previews = undefined
            context.prepared = undefined
        }
        if (error instanceof ImageUploadError) {
            reportError(error, { context: "cloudSave", extra: { assets: error.labels, causes: error.causes.map(cause => String(cause)), saveMode: job.mode } })
        }
        dispatch(jobFailed({
            id: job.id,
            error: error instanceof ImageUploadError || (error instanceof Error && OWN_MESSAGES.includes(error.message))
                ? error.message
                : getApiErrorMessage(error, job.type === SaveJobType.Rename ? "Couldn't rename the save" : "Couldn't save"),
            failedLabels: error instanceof ImageUploadError ? error.labels : [],
            conflict: getApiErrorCode(error) === SAVE_CONFLICT,
        }))
    }
}

export const processSaveQueue = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
    const { jobs } = getState().saveJobs
    if (jobs.some(isJobRunning)) return
    const next = jobs.find(job => job.status === SaveJobStatus.Queued)
    if (!next) return
    await runJob(next, dispatch, getState)
    await dispatch(processSaveQueue())
}

function saveLocally({ editor, saveId, name, isNew }: SaveRequest): AppThunk<Promise<boolean>> {
    return async (dispatch, getState) => {
        const snapshot = editor.selectInfo(getState())
        const table = savesTable(editor.saveMode)
        const result = await safeDb(async () => {
            if (!isNew) return (await table.update(saveId, { saveInfo: snapshot, updateTime: new Date().toISOString() })) > 0
            if (await table.count() >= appConfig.limits.card.localSaveMaxLen) return false
            await table.add({ ...createSaveFile(snapshot, name), id: saveId })
            return true
        }, isNew ? "createLocalSave" : "overwriteLocalSave")
        if (!result.ok || !result.data) {
            dispatch(showAlert("Failure", isNew && result.ok ? "Your local saves are full. Delete one first." : "Could not save to this device"))
            return false
        }
        dispatch(editor.markSaved({ location: SaveLocation.Local, save: { id: saveId, name }, savedHash: hashCard(snapshot) }))
        dispatch(showAlert("Success", "Saved"))
        return true
    }
}

function enqueue(editor: CardEditorDefinition, type: SaveJobType, saveId: string, name: string): AppThunk<Promise<boolean>> {
    return async (dispatch, getState) => {
        const id = nanoid()
        contexts.set(id, { editor, uploaded: {} })
        dispatch(queueJob({ id, type, mode: editor.saveMode, saveId, name, loadId: editor.selectLoadId(getState()) }))
        pruneContexts(getState)
        await dispatch(processSaveQueue())
        return true
    }
}

export function requestSave(request: SaveRequest): AppThunk<Promise<boolean>> {
    return async dispatch => {
        if (request.location === SaveLocation.Local) return dispatch(saveLocally(request))
        return dispatch(enqueue(request.editor, request.isNew ? SaveJobType.Create : SaveJobType.Overwrite, request.saveId, request.name))
    }
}

export const NEW_CLOUD_SAVE_NAME = "New save file"

export function ensureCloudSave(editor: CardEditorDefinition): AppThunk<Promise<{ id: string, name: string } | null>> {
    return async (dispatch, getState) => {
        const isSaved = () => {
            const active = editor.selectActiveSave(getState(), SaveLocation.Cloud)
            return active && !editor.selectIsUnsaved(getState(), SaveLocation.Cloud) ? active : null
        }
        if (isSaved()) return isSaved()
        const active = editor.selectActiveSave(getState(), SaveLocation.Cloud)
        const info = editor.selectInfo(getState())
        const name = active?.name ?? ((info.name.trim() || info.title.trim()).slice(0, SAVE_NAME_MAX_LENGTH) || NEW_CLOUD_SAVE_NAME)
        await dispatch(requestSave({ editor, location: SaveLocation.Cloud, saveId: active?.id ?? uuid(), name, isNew: !active }))
        return isSaved()
    }
}

export function requestRename({ editor, location, saveId, name }: SaveTargetRequest): AppThunk<Promise<boolean>> {
    return async dispatch => {
        if (location === SaveLocation.Local) {
            const result = await safeDb(() => savesTable(editor.saveMode).update(saveId, { name, updateTime: new Date().toISOString() }), "renameLocalSave")
            if (!result.ok) {
                dispatch(showAlert("Failure", "Could not rename the save"))
                return false
            }
            dispatch(editor.renameActiveSave({ location, id: saveId, name }))
            dispatch(showAlert("Success", "Renamed"))
            return true
        }
        return dispatch(enqueue(editor, SaveJobType.Rename, saveId, name))
    }
}

export const retrySaveJob = (id: string): AppThunk<Promise<void>> => async dispatch => {
    dispatch(retryJob(id))
    await dispatch(processSaveQueue())
}

export const overwriteAnyway = (id: string): AppThunk<Promise<void>> => async dispatch => {
    dispatch(forceJob(id))
    await dispatch(processSaveQueue())
}

export const dismissSaveJob = (id: string): AppThunk => (dispatch, getState) => {
    dispatch(removeJob(id))
    pruneContexts(getState)
}
