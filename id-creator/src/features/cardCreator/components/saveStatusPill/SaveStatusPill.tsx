'use client'
import { ReactElement, useState } from "react"
import { shallowEqual } from "react-redux"
import uuid from "react-uuid"
import { AlertRegionPortal } from "components/alertPopUp/AlertRegion"
import { SaveLocation } from "features/cardCreator/constants"
import { editorForSaveMode } from "features/cardCreator/editors/cardEditors"
import { SaveJob, SaveJobStatus, SaveJobType } from "features/cardCreator/stores/SaveJobSlice"
import { dismissSaveJob, overwriteAnyway, requestSave, retrySaveJob } from "features/cardCreator/utils/save/runCloudSave"
import SaveNameDialog from "features/cardCreator/components/settingMenu/SaveNameDialog"
import { useAppDispatch, useAppSelector } from "stores/AppStore"
import "./SaveStatusPill.css"

function statusText(job: SaveJob): string {
    if (job.status === SaveJobStatus.Failed) return job.error ?? ""
    if (job.type === SaveJobType.Rename) return `Renaming to ${job.name}...`
    if (job.status === SaveJobStatus.Queued) return `Waiting to save ${job.name}...`
    if (job.status === SaveJobStatus.Capturing) return "Capturing card..."
    if (job.status === SaveJobStatus.Uploading && job.progress.total > 0) return `Saving... ${job.progress.done}/${job.progress.total}`
    return "Saving..."
}

function Pill({ job, onSaveAsNew }: { job: SaveJob, onSaveAsNew: (job: SaveJob) => void }): ReactElement {
    const dispatch = useAppDispatch()
    const failed = job.status === SaveJobStatus.Failed
    const progress = job.progress.total > 0 ? job.progress.done / job.progress.total : 0
    return <div className={`save-status-pill ${failed ? "failed" : ""}`} role={failed ? "alert" : "status"}>
        <span>{statusText(job)}</span>
        {job.status === SaveJobStatus.Uploading && <div className="save-status-pill-bar" aria-hidden="true"><i style={{ width: `${progress * 100}%` }}/></div>}
        {failed && <div className="save-status-pill-actions">
            {job.conflict
                ? <>
                    <button type="button" onClick={() => dispatch(overwriteAnyway(job.id))}>Overwrite anyway</button>
                    <button type="button" onClick={() => onSaveAsNew(job)}>Save as new</button>
                </>
                : <button type="button" onClick={() => dispatch(retrySaveJob(job.id))}>Retry</button>}
            <button type="button" onClick={() => dispatch(dismissSaveJob(job.id))}>Dismiss</button>
        </div>}
    </div>
}

export default function SaveStatusPill(): ReactElement {
    const dispatch = useAppDispatch()
    const jobs = useAppSelector(state => state.saveJobs.jobs, shallowEqual)
    const [copyOf, setCopyOf] = useState<SaveJob | null>(null)

    function saveAsNew(name: string) {
        if (!copyOf) return
        dispatch(dismissSaveJob(copyOf.id))
        dispatch(requestSave({ editor: editorForSaveMode(copyOf.mode), location: SaveLocation.Cloud, saveId: uuid(), name, isNew: true }))
    }

    return <>
        <SaveNameDialog open={copyOf !== null} title="Save as a new save" submitLabel="Create"
            initialName={copyOf ? `${copyOf.name} (copy)` : ""} onSubmit={saveAsNew} onClose={() => setCopyOf(null)}/>
        <AlertRegionPortal>
            {jobs.map(job => <Pill key={job.id} job={job} onSaveAsNew={setCopyOf}/>)}
        </AlertRegionPortal>
    </>
}
