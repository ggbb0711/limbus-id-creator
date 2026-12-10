import { act, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import AlertPopUp from 'components/alertPopUp/AlertPopUp'
import { AlertRegionProvider } from 'components/alertPopUp/AlertRegion'
import { SaveLocation } from 'features/cardCreator/constants'
import { idEditor } from 'features/cardCreator/editors/idEditor'
import { CardInfo } from 'features/cardCreator/types/CardInfo'
import { ISaveFile } from 'features/cardCreator/types/ISaveFile'
import { registerCaptureTarget, requestSave } from 'features/cardCreator/utils/save/runCloudSave'
import { makeStore } from 'stores/AppStore'
import { ImageUploadError } from 'utils/image/uploadImages'
import SaveStatusPill from './SaveStatusPill'

const mockPrepare = jest.fn()
const mockUpdate = jest.fn()

jest.mock('utils/reportError', () => ({ reportError: jest.fn() }))
jest.mock('features/cardCreator/utils/save/prepareCloudSave', () => ({
    createThumbnail: async () => new Blob(['thumb']),
    prepareCloudSave: (...args: unknown[]) => mockPrepare(...args),
}))
jest.mock('features/cardCreator/api/SaveInfoApi', () => ({
    SaveInfoApi: { endpoints: { updateSave: { initiate: (args: unknown) => () => ({ unwrap: () => mockUpdate(args) }) } } },
}))

function setup() {
    const store = makeStore()
    render(<Provider store={store}><AlertRegionProvider><AlertPopUp/><SaveStatusPill/></AlertRegionProvider></Provider>)
    return store
}

const save = () => requestSave({ editor: idEditor, location: SaveLocation.Cloud, saveId: 's1', name: 'My save', isNew: false })

describe('SaveStatusPill', () => {
    let unregister: () => void
    beforeEach(() => {
        unregister = registerCaptureTarget('ID', { current: document.createElement('div') })
        mockPrepare.mockReset().mockImplementation(async (file: ISaveFile<CardInfo>) => file)
        mockUpdate.mockReset().mockImplementation(async ({ save }: { save: ISaveFile<CardInfo> }) => ({ ...save, saveTime: 'T' }))
    })
    afterEach(() => unregister())

    it('shows one saved alert and no pill after a successful save', async () => {
        const store = setup()
        await act(async () => { await store.dispatch(save()) })
        expect(store.getState().alert.value.map(alert => alert.status)).toEqual(['Success'])
        expect(store.getState().saveJobs.jobs).toEqual([])
        expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    })

    it('shows the failed pill with retry and no alert when an upload fails', async () => {
        mockPrepare.mockRejectedValue(new ImageUploadError(['Splash art'], [new Error('403')]))
        const store = setup()
        await act(async () => { await store.dispatch(save()) })
        expect(screen.getByRole('alert')).toHaveTextContent('Splash art')
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
        expect(store.getState().alert.value).toEqual([])
    })

    it('offers to overwrite or save as new after a conflict', async () => {
        mockUpdate.mockRejectedValue({ status: 409, data: { errorCode: 'SAVE_CONFLICT' } })
        const store = setup()
        await act(async () => { await store.dispatch(save()) })
        expect(screen.getByRole('button', { name: 'Overwrite anyway' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Save as new' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    })
})
