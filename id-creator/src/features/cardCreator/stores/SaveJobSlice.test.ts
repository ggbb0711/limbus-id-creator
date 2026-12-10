import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import {
    NewSaveJob, SaveJobReducer, SaveJobState, SaveJobStatus, SaveJobType,
    captureStarted, commitStarted, forceJob, jobFailed, jobFinished, queueJob, retryJob, uploadStarted,
} from './SaveJobSlice'

const request = (overrides: Partial<NewSaveJob> = {}): NewSaveJob => ({ id: 'j1', type: SaveJobType.Overwrite, mode: 'ID', saveId: 's1', name: 'Save', loadId: 0, ...overrides })
const apply = (...actions: Parameters<typeof SaveJobReducer>[1][]): SaveJobState => actions.reduce(SaveJobReducer, { jobs: [] })

describe('SaveJobSlice', () => {
    it('moves a job through capture, upload and commit', () => {
        const snapshot = createIdInfo({ title: 'Snap' })
        let state = apply(queueJob(request()))
        expect(state.jobs[0].status).toBe(SaveJobStatus.Queued)
        state = SaveJobReducer(state, captureStarted('j1'))
        expect(state.jobs[0].status).toBe(SaveJobStatus.Capturing)
        state = SaveJobReducer(state, uploadStarted({ id: 'j1', snapshot }))
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Uploading, snapshot })
        state = SaveJobReducer(state, commitStarted('j1'))
        expect(state.jobs[0].status).toBe(SaveJobStatus.Saving)
        state = SaveJobReducer(state, jobFinished('j1'))
        expect(state.jobs).toEqual([])
    })

    it('runs a save requested while it is running exactly once more, as an overwrite', () => {
        let state = apply(queueJob(request({ type: SaveJobType.Create })), captureStarted('j1'), queueJob(request({ id: 'j2' })), queueJob(request({ id: 'j3', name: 'Latest' })))
        expect(state.jobs).toHaveLength(1)
        state = SaveJobReducer(state, jobFinished('j1'))
        expect(state.jobs).toHaveLength(1)
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Queued, type: SaveJobType.Overwrite, name: 'Latest', snapshot: null, rerun: false })
        state = SaveJobReducer(state, captureStarted('j1'))
        state = SaveJobReducer(state, jobFinished('j1'))
        expect(state.jobs).toEqual([])
    })

    it('does not add a second job for a save that is still queued', () => {
        const state = apply(queueJob(request()), queueJob(request({ id: 'j2' })))
        expect(state.jobs.map(job => job.id)).toEqual(['j1'])
        expect(state.jobs[0].rerun).toBe(false)
    })

    it('keeps jobs for different saves and renames in request order', () => {
        const state = apply(queueJob(request()), queueJob(request({ id: 'j2', saveId: 's2' })), queueJob(request({ id: 'j3', type: SaveJobType.Rename })))
        expect(state.jobs.map(job => job.id)).toEqual(['j1', 'j2', 'j3'])
    })

    it('replaces a failed job when the same save is requested again', () => {
        const state = apply(queueJob(request()), jobFailed({ id: 'j1', error: 'x', failedLabels: [], conflict: false }), queueJob(request({ id: 'j2' })))
        expect(state.jobs.map(job => [job.id, job.status])).toEqual([['j2', SaveJobStatus.Queued]])
    })

    it('drops the old snapshot when a save requested during a failed run is retried', () => {
        const state = apply(queueJob(request()), uploadStarted({ id: 'j1', snapshot: createIdInfo() }), queueJob(request({ id: 'j2' })), jobFailed({ id: 'j1', error: 'x', failedLabels: [], conflict: false }))
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Failed, snapshot: null, rerun: false })
    })

    it('requeues a failed job on retry keeping its snapshot, and forces it on overwrite anyway', () => {
        const snapshot = createIdInfo()
        let state = apply(queueJob(request()), uploadStarted({ id: 'j1', snapshot }), jobFailed({ id: 'j1', error: 'x', failedLabels: ['Splash art'], conflict: true }))
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Failed, failedLabels: ['Splash art'], conflict: true })
        state = SaveJobReducer(state, retryJob('j1'))
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Queued, snapshot, failedLabels: [], conflict: false, force: false })
        state = SaveJobReducer(state, jobFailed({ id: 'j1', error: 'x', failedLabels: [], conflict: true }))
        state = SaveJobReducer(state, forceJob('j1'))
        expect(state.jobs[0]).toMatchObject({ status: SaveJobStatus.Queued, force: true })
    })
})
