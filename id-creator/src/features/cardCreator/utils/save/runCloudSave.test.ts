import 'fake-indexeddb/auto'
import { SaveLocation } from 'features/cardCreator/constants'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { SaveJobStatus } from 'features/cardCreator/stores/SaveJobSlice'
import { CardInfo } from 'features/cardCreator/types/CardInfo'
import { ISaveFile } from 'features/cardCreator/types/ISaveFile'
import { savesTable } from 'features/cardCreator/utils/save/indexDB'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { PrepareOptions } from 'features/cardCreator/utils/save/prepareCloudSave'
import { makeStore } from 'stores/AppStore'
import { setCredentials } from 'stores/slices/AuthSlice'
import { ImageUploadError } from 'utils/image/uploadImages'
import { clearPreviewCache, ensureCloudSave, overwriteAnyway, registerCaptureTarget, requestRename, requestSave, retrySaveJob } from './runCloudSave'
import { PagePreview } from 'features/cardCreator/utils/save/prepareCloudSave'
import { UploadedImage } from 'utils/image/uploadImages'

const mockThumbnail = jest.fn()
const mockPrepare = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockRename = jest.fn()

jest.mock('utils/reportError', () => ({ reportError: jest.fn() }))
jest.mock('features/cardCreator/utils/save/prepareCloudSave', () => ({
    prepareCloudSave: (...args: unknown[]) => mockPrepare(...args),
    previewKey: (hash: string) => `preview:${hash}`,
}))

jest.mock('features/cardCreator/api/SaveInfoApi', () => {
    const endpoint = (mock: () => jest.Mock) => ({ initiate: (args: unknown) => () => ({ unwrap: () => mock()(args) }) })
    return { SaveInfoApi: { endpoints: { createSave: endpoint(() => mockCreate), updateSave: endpoint(() => mockUpdate), renameSave: endpoint(() => mockRename) } } }
})

function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (reason: unknown) => void
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
    return { promise, resolve, reject }
}

const savedResponse = (saveTime: string) => async ({ save }: { save: ISaveFile<CardInfo> }) => ({ ...save, saveTime })
const conflict = { status: 409, data: { errorCode: 'SAVE_CONFLICT' } }

function setup() {
    const store = makeStore()
    store.dispatch(setCredentials({ accessToken: 't', user: { id: 'me', userEmail: '', userName: '', userIcon: '' } }))
    store.dispatch(idEditor.setInfo({ ...idEditor.selectInfo(store.getState()), title: 'Original' }))
    return store
}

const cloudSave = (overrides: Partial<Parameters<typeof requestSave>[0]> = {}) =>
    requestSave({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'My save', isNew: false, ...overrides })

let unregister: () => void

describe('runCloudSave', () => {
    beforeEach(() => {
        clearPreviewCache()
        unregister = registerCaptureTarget('ID', pageId => mockThumbnail(pageId))
        mockThumbnail.mockReset().mockResolvedValue(new Blob(['thumb']))
        mockPrepare.mockReset().mockImplementation(async (save: ISaveFile<CardInfo>) => save)
        mockCreate.mockReset().mockImplementation(savedResponse('2026-01-01T00:00:00.001Z'))
        mockUpdate.mockReset().mockImplementation(savedResponse('2026-01-01T00:00:00.002Z'))
        mockRename.mockReset().mockResolvedValue({})
    })
    afterEach(() => unregister())

    it('saves a card with no cloud save as a new save named after the card, then returns it', async () => {
        const store = setup()
        store.dispatch(idEditor.updateBaseField('name', 'LCD Ishmael'))

        const saved = await store.dispatch(ensureCloudSave(idEditor))

        expect(mockCreate.mock.calls[0][0].save.name).toBe('LCD Ishmael')
        expect(saved).toMatchObject({ name: 'LCD Ishmael' })
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.id).toBe(saved?.id)
    })

    it('does not save again when the cloud save has no changes, and overwrites it when it has', async () => {
        const store = setup()
        await store.dispatch(cloudSave())

        expect(await store.dispatch(ensureCloudSave(idEditor))).toMatchObject({ id: 's1' })
        expect(mockUpdate).toHaveBeenCalledTimes(1)

        store.dispatch(idEditor.updateBaseField('title', 'Edited'))
        expect(await store.dispatch(ensureCloudSave(idEditor))).toMatchObject({ id: 's1' })
        expect(mockUpdate).toHaveBeenCalledTimes(2)
        expect(mockCreate).not.toHaveBeenCalled()
    })

    it('returns nothing when the cloud save fails', async () => {
        const store = setup()
        mockCreate.mockRejectedValue({ status: 500, data: {} })

        expect(await store.dispatch(ensureCloudSave(idEditor))).toBeNull()
    })

    it('takes the snapshot before uploading so later edits are not saved', async () => {
        const store = setup()
        const upload = deferred<ISaveFile<CardInfo>>()
        mockPrepare.mockImplementation(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const saving = store.dispatch(cloudSave())
        await Promise.resolve()
        await new Promise(resolve => setTimeout(resolve, 0))
        store.dispatch(idEditor.updateBaseField('title', 'Edited later'))
        upload.resolve({} as ISaveFile<CardInfo>)
        await saving

        expect(mockUpdate.mock.calls[0][0].save.saveInfo.title).toBe('Original')
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(true)
    })

    it('updates the active save, its save time and the saved state on success', async () => {
        const store = setup()

        await store.dispatch(cloudSave())

        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)).toMatchObject({ id: 's1', name: 'My save', saveTime: '2026-01-01T00:00:00.002Z' })
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
        expect(store.getState().saveJobs.jobs).toEqual([])
        expect(store.getState().alert.value.map(alert => alert.status)).toEqual(['Success'])
    })

    it('marks the job failed with the image names and sends no save when an upload fails', async () => {
        const store = setup()
        mockPrepare.mockRejectedValue(new ImageUploadError(['Splash art'], [new Error('403')]))

        await store.dispatch(cloudSave())

        expect(store.getState().saveJobs.jobs[0]).toMatchObject({ status: SaveJobStatus.Failed, failedLabels: ['Splash art'] })
        expect(mockUpdate).not.toHaveBeenCalled()
        expect(store.getState().alert.value).toEqual([])
    })

    it('retries an upload with the same snapshot and the files that already uploaded, without capturing again', async () => {
        const store = setup()
        mockPrepare.mockRejectedValueOnce(new ImageUploadError(['Splash art'], [new Error('403')]))
        await store.dispatch(cloudSave())
        store.dispatch(idEditor.updateBaseField('title', 'Edited after failure'))

        await store.dispatch(retrySaveJob(store.getState().saveJobs.jobs[0].id))

        expect(mockThumbnail).toHaveBeenCalledTimes(1)
        expect(mockPrepare).toHaveBeenCalledTimes(2)
        const [first, second] = mockPrepare.mock.calls as [ISaveFile<CardInfo>, PagePreview[], unknown, PrepareOptions][]
        expect(second[3].uploadCache).toBe(first[3].uploadCache)
        expect(mockUpdate.mock.calls[0][0].save.saveInfo.title).toBe('Original')
    })

    it('does not upload again when only the save request failed', async () => {
        const store = setup()
        mockUpdate.mockRejectedValueOnce({ status: 500, data: {} })
        await store.dispatch(cloudSave())

        await store.dispatch(retrySaveJob(store.getState().saveJobs.jobs[0].id))

        expect(mockPrepare).toHaveBeenCalledTimes(1)
        expect(mockUpdate).toHaveBeenCalledTimes(2)
        expect(store.getState().saveJobs.jobs).toEqual([])
    })

    it('uploads again on retry when the server no longer has an uploaded image', async () => {
        const store = setup()
        mockUpdate.mockRejectedValueOnce({ status: 400, data: { errorCode: 'IMAGE_NOT_UPLOADED' } })
        await store.dispatch(cloudSave())

        await store.dispatch(retrySaveJob(store.getState().saveJobs.jobs[0].id))

        expect(mockThumbnail).toHaveBeenCalledTimes(1)
        expect(mockPrepare).toHaveBeenCalledTimes(2)
        const [first, second] = mockPrepare.mock.calls as [ISaveFile<CardInfo>, PagePreview[], unknown, PrepareOptions][]
        expect(second[3].uploadCache).not.toBe(first[3].uploadCache)
        expect(second[3].uploadCache).toEqual({})
        expect(store.getState().saveJobs.jobs).toEqual([])
    })

    it('sends the last known save time, and on a conflict overwrites without it when asked', async () => {
        const store = setup()
        store.dispatch(idEditor.markSaved({ location: SaveLocation.Cloud, save: { id: 's1', userId: 'me', name: 'My save', saveTime: 'T0' }, savedHash: '' }))
        mockUpdate.mockRejectedValueOnce(conflict)

        await store.dispatch(cloudSave())

        expect(mockUpdate.mock.calls[0][0].expectedSaveTime).toBe('T0')
        expect(store.getState().saveJobs.jobs[0]).toMatchObject({ status: SaveJobStatus.Failed, conflict: true })

        await store.dispatch(overwriteAnyway(store.getState().saveJobs.jobs[0].id))

        expect(mockUpdate.mock.calls[1][0].expectedSaveTime).toBeUndefined()
        expect(store.getState().saveJobs.jobs).toEqual([])
    })

    it('saves a conflicted card as a new save', async () => {
        const store = setup()
        mockUpdate.mockRejectedValueOnce(conflict)
        await store.dispatch(cloudSave())

        await store.dispatch(cloudSave({ saveId: 's2', name: 'Copy', isNew: true }))

        expect(mockCreate.mock.calls[0][0].save).toMatchObject({ id: 's2', name: 'Copy' })
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.id).toBe('s2')
    })

    it('runs one more save with the latest card when saved again while saving', async () => {
        const store = setup()
        const upload = deferred<void>()
        mockPrepare.mockImplementationOnce(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const first = store.dispatch(cloudSave())
        await new Promise(resolve => setTimeout(resolve, 0))
        store.dispatch(idEditor.updateBaseField('title', 'Second'))
        await store.dispatch(cloudSave())
        await store.dispatch(cloudSave())
        upload.resolve()
        await first

        expect(mockUpdate.mock.calls.map(([args]) => args.save.saveInfo.title)).toEqual(['Original', 'Second'])
    })

    it('queues a rename behind a save in flight', async () => {
        const store = setup()
        const upload = deferred<void>()
        mockPrepare.mockImplementationOnce(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const saving = store.dispatch(cloudSave())
        await new Promise(resolve => setTimeout(resolve, 0))
        await store.dispatch(requestRename({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'Renamed' }))
        expect(mockRename).not.toHaveBeenCalled()

        upload.resolve()
        await saving

        expect(mockRename).toHaveBeenCalledWith({ saveMode: 'ID', saveId: 's1', name: 'Renamed' })
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.name).toBe('Renamed')
    })

    it('does not make the save active when another card was loaded while it saved', async () => {
        const store = setup()
        const upload = deferred<void>()
        mockPrepare.mockImplementationOnce(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const saving = store.dispatch(cloudSave())
        await new Promise(resolve => setTimeout(resolve, 0))
        store.dispatch(idEditor.loadSave(createIdInfo({ title: 'Other' }), SaveLocation.Cloud, { id: 's9', userId: 'me', name: 'Other' }))
        upload.resolve()
        await saving

        expect(mockUpdate).toHaveBeenCalledTimes(1)
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.id).toBe('s9')
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
    })

    it('keeps the newest save time when the same save is reloaded while it saves', async () => {
        const store = setup()
        const upload = deferred<void>()
        mockPrepare.mockImplementationOnce(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const saving = store.dispatch(cloudSave())
        await new Promise(resolve => setTimeout(resolve, 0))
        store.dispatch(idEditor.loadSave(createIdInfo({ title: 'Reloaded' }), SaveLocation.Cloud, { id: 's1', userId: 'me', name: 'My save', saveTime: 'OLD' }))
        upload.resolve()
        await saving

        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.saveTime).toBe('2026-01-01T00:00:00.002Z')
        expect(idEditor.selectIsUnsaved(store.getState(), SaveLocation.Cloud)).toBe(false)
    })

    it('fails a queued save instead of saving a card loaded after it was requested', async () => {
        const store = setup()
        const upload = deferred<void>()
        mockPrepare.mockImplementationOnce(async (save: ISaveFile<CardInfo>) => { await upload.promise; return save })

        const first = store.dispatch(cloudSave({ saveId: 's0' }))
        await new Promise(resolve => setTimeout(resolve, 0))
        await store.dispatch(cloudSave())
        store.dispatch(idEditor.loadSave(createIdInfo({ title: 'Other' }), SaveLocation.Cloud, { id: 's9', userId: 'me', name: 'Other' }))
        upload.resolve()
        await first

        expect(mockUpdate.mock.calls.map(([args]) => args.save.id)).toEqual(['s0'])
        expect(store.getState().saveJobs.jobs[0]).toMatchObject({ saveId: 's1', status: SaveJobStatus.Failed })
    })

    it('keeps a rename that finished before a queued overwrite', async () => {
        const store = setup()
        store.dispatch(idEditor.markSaved({ location: SaveLocation.Cloud, save: { id: 's1', userId: 'me', name: 'Old' }, savedHash: '' }))
        const rename = deferred<void>()
        mockRename.mockImplementationOnce(() => rename.promise)

        const renaming = store.dispatch(requestRename({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'New' }))
        await store.dispatch(cloudSave({ name: 'Old' }))
        rename.resolve()
        await renaming

        expect(mockUpdate.mock.calls[0][0].save.name).toBe('New')
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Cloud)?.name).toBe('New')
    })

    it('fails instead of capturing another card when this editor is not open', async () => {
        const store = setup()
        unregister()

        await store.dispatch(cloudSave())

        expect(store.getState().saveJobs.jobs[0].status).toBe(SaveJobStatus.Failed)
        expect(mockThumbnail).not.toHaveBeenCalled()
    })

    it('saves locally right away and makes it the active local save', async () => {
        const store = setup()
        await savesTable('ID').clear()

        await store.dispatch(requestSave({ editor: idEditor, location: SaveLocation.Local, saveId: 'l1', name: 'Local', isNew: true }))

        expect((await savesTable('ID').get('l1'))?.saveInfo.title).toBe('Original')
        expect(idEditor.selectActiveSave(store.getState(), SaveLocation.Local)).toMatchObject({ id: 'l1', name: 'Local' })
        expect(store.getState().saveJobs.jobs).toEqual([])
    })

    describe('page previews', () => {
        const withTwoPages = () => {
            const store = setup()
            store.dispatch(idEditor.pageActions.addPage())
            return store
        }
        const cacheUploads = () => mockPrepare.mockImplementation(async (save: ISaveFile<CardInfo>, previews: PagePreview[], _: unknown, options: PrepareOptions) => {
            previews.forEach(preview => { (options.uploadCache as Record<string, UploadedImage>)[`preview:${preview.hash}`] = { url: `https://s3/${preview.hash}.webp`, fileId: preview.hash } })
            return save
        })

        it('renders every page of the card', async () => {
            const store = withTwoPages()
            await store.dispatch(cloudSave())
            const pageIds = idEditor.selectInfo(store.getState()).pages.map(page => page.id)
            expect(mockThumbnail.mock.calls.map(([pageId]) => pageId)).toEqual(pageIds)
            const previews = mockPrepare.mock.calls[0][1] as PagePreview[]
            expect(previews.map(preview => preview.pageId)).toEqual(pageIds)
        })

        it('does not render or upload again pages that have not changed since the last save', async () => {
            const store = withTwoPages()
            cacheUploads()
            await store.dispatch(cloudSave())
            mockThumbnail.mockClear()
            store.dispatch(idEditor.pageActions.updatePage('height', 1500))

            await store.dispatch(cloudSave())

            const changedPage = idEditor.selectOpenPage(store.getState()).id
            expect(mockThumbnail.mock.calls).toEqual([[changedPage]])
            const previews = mockPrepare.mock.calls[1][1] as PagePreview[]
            expect(previews.filter(preview => preview.blob).map(preview => preview.pageId)).toEqual([changedPage])
        })

        it('renders every page again after the server lost an uploaded image', async () => {
            const store = withTwoPages()
            cacheUploads()
            await store.dispatch(cloudSave())
            mockUpdate.mockRejectedValueOnce({ status: 400, data: { errorCode: 'IMAGE_NOT_UPLOADED' } })
            store.dispatch(idEditor.pageActions.updatePage('height', 1500))
            await store.dispatch(cloudSave())
            mockThumbnail.mockClear()

            await store.dispatch(retrySaveJob(store.getState().saveJobs.jobs[0].id))

            expect(mockThumbnail).toHaveBeenCalledTimes(2)
            expect(store.getState().saveJobs.jobs).toEqual([])
        })
    })
})
