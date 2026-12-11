import { createSlice, PayloadAction } from "@reduxjs/toolkit"
import { SaveMode } from "features/cardCreator/constants"
import { CardInfo } from "features/cardCreator/types/CardInfo"

export enum SaveJobStatus {
    Queued = "Queued",
    Capturing = "Capturing",
    Uploading = "Uploading",
    Saving = "Saving",
    Failed = "Failed",
}

export enum SaveJobType {
    Create = "Create",
    Overwrite = "Overwrite",
    Rename = "Rename",
}

export interface SaveJob {
    id: string
    type: SaveJobType
    mode: SaveMode
    saveId: string
    name: string
    loadId: number
    status: SaveJobStatus
    progress: { done: number, total: number }
    snapshot: CardInfo | null
    rerun: boolean
    force: boolean
    failedLabels: string[]
    error: string | null
    conflict: boolean
}

export type NewSaveJob = Pick<SaveJob, "id" | "type" | "mode" | "saveId" | "name" | "loadId">

export interface SaveJobState {
    jobs: SaveJob[]
}

const RUNNING_STATUSES: readonly SaveJobStatus[] = [SaveJobStatus.Capturing, SaveJobStatus.Uploading, SaveJobStatus.Saving]

export const isSaveJob = (job: Pick<SaveJob, "type">): boolean => job.type !== SaveJobType.Rename

export const isJobRunning = (job: SaveJob): boolean => RUNNING_STATUSES.includes(job.status)

const initialState: SaveJobState = { jobs: [] }

function updateJob(state: SaveJobState, id: string, update: (job: SaveJob) => void) {
    const job = state.jobs.find(job => job.id === id)
    if (job) update(job)
}

const SaveJobSlice = createSlice({
    name: "saveJobs",
    initialState,
    reducers: {
        queueJob(state, action: PayloadAction<NewSaveJob>) {
            const request = action.payload
            if (isSaveJob(request)) {
                const existing = state.jobs.find(job => isSaveJob(job) && job.mode === request.mode && job.saveId === request.saveId)
                if (existing && existing.status !== SaveJobStatus.Failed) {
                    existing.name = request.name
                    existing.loadId = request.loadId
                    if (existing.status !== SaveJobStatus.Queued) existing.rerun = true
                    return
                }
                if (existing) state.jobs = state.jobs.filter(job => job !== existing)
            }
            state.jobs.push({
                ...request,
                status: SaveJobStatus.Queued,
                progress: { done: 0, total: 0 },
                snapshot: null,
                rerun: false,
                force: false,
                failedLabels: [],
                error: null,
                conflict: false,
            })
        },
        captureStarted(state, action: PayloadAction<string>) {
            updateJob(state, action.payload, job => {
                job.status = SaveJobStatus.Capturing
                job.snapshot = null
            })
        },
        uploadStarted(state, action: PayloadAction<{ id: string, snapshot: CardInfo }>) {
            updateJob(state, action.payload.id, job => {
                job.status = SaveJobStatus.Uploading
                job.snapshot = action.payload.snapshot
            })
        },
        uploadProgressed(state, action: PayloadAction<{ id: string, done: number, total: number }>) {
            updateJob(state, action.payload.id, job => {
                job.progress = { done: action.payload.done, total: action.payload.total }
            })
        },
        commitStarted(state, action: PayloadAction<string>) {
            updateJob(state, action.payload, job => {
                job.status = SaveJobStatus.Saving
            })
        },
        jobFailed(state, action: PayloadAction<{ id: string, error: string, failedLabels: string[], conflict: boolean }>) {
            updateJob(state, action.payload.id, job => {
                job.status = SaveJobStatus.Failed
                job.error = action.payload.error
                job.failedLabels = action.payload.failedLabels
                job.conflict = action.payload.conflict
                if (job.rerun) job.snapshot = null
                job.rerun = false
            })
        },
        jobFinished(state, action: PayloadAction<string>) {
            const job = state.jobs.find(job => job.id === action.payload)
            if (!job) return
            if (!job.rerun) {
                state.jobs = state.jobs.filter(other => other !== job)
                return
            }
            job.status = SaveJobStatus.Queued
            job.type = SaveJobType.Overwrite
            job.snapshot = null
            job.rerun = false
            job.force = false
            job.progress = { done: 0, total: 0 }
        },
        retryJob(state, action: PayloadAction<string>) {
            updateJob(state, action.payload, job => {
                if (job.status !== SaveJobStatus.Failed) return
                job.status = SaveJobStatus.Queued
                job.error = null
                job.failedLabels = []
                job.conflict = false
            })
        },
        forceJob(state, action: PayloadAction<string>) {
            updateJob(state, action.payload, job => {
                if (job.status !== SaveJobStatus.Failed) return
                job.status = SaveJobStatus.Queued
                job.force = true
                job.error = null
                job.conflict = false
            })
        },
        removeJob(state, action: PayloadAction<string>) {
            state.jobs = state.jobs.filter(job => job.id !== action.payload)
        },
    },
})

export const {
    queueJob,
    captureStarted,
    uploadStarted,
    uploadProgressed,
    commitStarted,
    jobFailed,
    jobFinished,
    retryJob,
    forceJob,
    removeJob,
} = SaveJobSlice.actions

export const SaveJobReducer = SaveJobSlice.reducer
