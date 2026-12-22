import imageCompression from 'browser-image-compression'
import encodeWebp from '@jsquash/webp/encode'
import { createIdInfo } from 'features/cardCreator/types/IIdInfo'
import { createOffenseSkill } from 'features/cardCreator/types/skills/offenseSkill/IOffenseSkill'
import { CARD_PREVIEW_LABEL, PrepareOptions, createThumbnail, prepareCloudSave, previewKey } from './prepareCloudSave'
import { ISaveFile } from 'features/cardCreator/types/ISaveFile'
import { CardInfo } from 'features/cardCreator/types/CardInfo'
import { createPage } from 'features/cardCreator/types/ICardPage'
import { createCustomEffect } from 'features/cardCreator/types/skills/customEffect/ICustomEffect'
import { createMentalEffect } from 'features/cardCreator/types/skills/mentalEffect/IMentalEffect'
import { ImagePurpose } from 'config/imageUpload'
import { ImageUploadError, UploadItem } from 'utils/image/uploadImages'

jest.mock('browser-image-compression', () => Object.assign(jest.fn(), {
    getFilefromDataUrl: jest.fn(async (data: string) => new File([data], 'f')),
    getDataUrlFromFile: jest.fn(),
}))
jest.mock('features/cardCreator/utils/image/TurnRefToImg', () => ({ __esModule: true, default: jest.fn(), renderThumbnail: jest.fn(async () => new Blob(['RIFF\0\0\0\0WEBP'], { type: 'image/webp' })) }))
jest.mock('utils/image/getImageDimensions', () => ({ __esModule: true, default: jest.fn(async () => ({ width: 900, height: 600 })) }))
jest.mock('@jsquash/webp/encode', () => ({ __esModule: true, default: jest.fn(async () => Uint8Array.from('RIFF\0\0\0\0WEBPencoded', c => c.charCodeAt(0)).buffer) }))

const encode = jest.mocked(encodeWebp)
const WEBP_HEADER = 'RIFF\0\0\0\0WEBP'
const textOf = async (blob: Blob) => String.fromCharCode(...new Uint8Array(await blob.arrayBuffer()))

beforeAll(() => {
    globalThis.createImageBitmap = jest.fn(async () => ({ width: 1, height: 1, close: () => {} }) as unknown as ImageBitmap)
    HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
        drawImage: () => {},
        getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    })) as unknown as HTMLCanvasElement['getContext']
})

const png = (data: string) => `data:image/png;base64,${data}`

const deepFreeze = <T>(value: T): T => {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze)
        Object.freeze(value)
    }
    return value
}

const cardWithImages = deepFreeze(createIdInfo({
    sinnerIcon: png('ICON'),
    splashArt: '/Images/splash.webp',
    skillDetails: [
        createOffenseSkill({ skillImage: png('SKILL') }),
        createMentalEffect(),
        createCustomEffect({ customImg: png('CUSTOM') }),
        createOffenseSkill({ skillImage: 'https://cdn.example/skill.webp' }),
    ],
    imageIds: { 'https://cdn.example/skill.webp': 'known-skill' },
}))

const compress = jest.mocked(imageCompression)
const IMAGE = 'data:image/png;base64,iVBORw0KGgo='
const ref = { current: document.createElement('div') }
const thumbnail = new Blob(['thumb'])

const saveFile = () => ({
    id: 's1', name: 'Save', saveTime: '', updateTime: '', previewImg: '',
    saveInfo: createIdInfo({
        splashArt: IMAGE,
        skillDetails: [createOffenseSkill({ skillImage: '' }), createOffenseSkill({ skillImage: '' }), createOffenseSkill({ skillImage: IMAGE })],
    }),
})

const createUploads = jest.fn(async (items: UploadItem[]) =>
    items.map(item => ({ fileId: `id-${item.purpose}`, publicUrl: `https://s3/${item.purpose}.webp`, reused: true })))

const previewsOf = (file: ISaveFile<CardInfo>) => file.saveInfo.pages.map(page => ({ pageId: page.id, hash: `hash-${page.id}`, blob: thumbnail }))
const prepare = (file: ISaveFile<CardInfo>, options?: PrepareOptions) => prepareCloudSave(file, previewsOf(file), createUploads, options)

describe('prepareCloudSave', () => {
    beforeEach(() => {
        compress.mockReset()
        createUploads.mockClear()
    })

    it('uploads the preview and every base64 image, then points the save at their urls', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const saved = await prepare(saveFile())
        expect(createUploads.mock.calls[0][0].map(item => item.purpose)).toEqual([ImagePurpose.Thumbnail, ImagePurpose.SplashArt, ImagePurpose.SkillImage])
        expect(saved.previewImg).toBe('https://s3/Thumbnail.webp')
        expect(saved.saveInfo.splashArt).toBe('https://s3/SplashArt.webp')
        expect(saved.saveInfo.skillDetails[2]).toMatchObject({ skillImage: 'https://s3/SkillImage.webp' })
    })

    it('uploads only base64 images with the purpose of their slot and swaps urls in a copy of the card', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const save = { ...saveFile(), saveInfo: cardWithImages }

        const saved = await prepare(save)

        expect(createUploads.mock.calls[0][0].map(item => item.purpose)).toEqual([
            ImagePurpose.Thumbnail, ImagePurpose.SinnerIcon, ImagePurpose.SkillImage, ImagePurpose.CustomEffectImage,
        ])
        expect(saved.saveInfo.sinnerIcon).toBe('https://s3/SinnerIcon.webp')
        expect(saved.saveInfo.splashArt).toBe('/Images/splash.webp')
        expect(saved.saveInfo.skillDetails[0]).toMatchObject({ skillImage: 'https://s3/SkillImage.webp' })
        expect(saved.saveInfo.skillDetails[2]).toMatchObject({ customImg: 'https://s3/CustomEffectImage.webp' })
        expect(saved.saveInfo.skillDetails[3]).toEqual({ ...cardWithImages.skillDetails[3], index: 3 })
        expect(cardWithImages.sinnerIcon).toBe(png('ICON'))
    })

    it('sends an id for every remote image in use plus the preview, dropping stale ones', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const save = { ...saveFile(), saveInfo: { ...cardWithImages, imageIds: { ...cardWithImages.imageIds, 'https://old/gone.webp': 'stale' } } }

        const saved = await prepare(save)

        expect(saved.saveInfo.imageIds).toEqual({
            'https://s3/Thumbnail.webp': 'id-Thumbnail',
            'https://s3/SinnerIcon.webp': 'id-SinnerIcon',
            'https://s3/SkillImage.webp': 'id-SkillImage',
            'https://s3/CustomEffectImage.webp': 'id-CustomEffectImage',
            'https://cdn.example/skill.webp': 'known-skill',
        })
    })

    describe('a remote image the card has no id for', () => {
        const fetchMock = jest.fn()
        beforeEach(() => { global.fetch = fetchMock })
        afterEach(() => { fetchMock.mockReset() })

        it('is downloaded and uploaded again', async () => {
            compress.mockImplementation(async () => new File(['x'], 'c.webp'))
            fetchMock.mockResolvedValue({ ok: true, blob: async () => new Blob(['remote']) })
            const save = { ...saveFile(), saveInfo: createIdInfo({ splashArt: 'https://old-bucket/splash.webp' }) }

            const saved = await prepare(save)

            expect(fetchMock).toHaveBeenCalledWith('https://old-bucket/splash.webp')
            expect(saved.saveInfo.splashArt).toBe('https://s3/SplashArt.webp')
            expect(saved.saveInfo.imageIds).toMatchObject({ 'https://s3/SplashArt.webp': 'id-SplashArt' })
        })

        it('is named when it cannot be downloaded', async () => {
            compress.mockImplementation(async () => new File(['x'], 'c.webp'))
            fetchMock.mockResolvedValue({ ok: false, status: 404 })
            const save = { ...saveFile(), saveInfo: createIdInfo({ splashArt: 'https://old-bucket/splash.webp' }) }

            const error = await prepare(save).catch((e: unknown) => e) as ImageUploadError

            expect(error.labels).toEqual(['Splash art'])
        })
    })

    it('compresses each image to the size limit of its purpose', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        await prepare(saveFile())
        expect(compress.mock.calls.map(([, options]) => options.maxSizeMB).sort()).toEqual([0.5, 2])
    })

    it('names every image that failed instead of failing generically', async () => {
        compress.mockRejectedValue(new Error('corrupt'))
        const error = await prepare(saveFile()).catch((e: unknown) => e) as ImageUploadError
        expect(error).toBeInstanceOf(ImageUploadError)
        expect(error.labels.sort()).toEqual(['Skill 3 image', 'Splash art'])
        expect(createUploads).not.toHaveBeenCalled()
        expect(error.message).toMatch(/^Couldn't process: /)
    })

    it('names an image whose data url cannot be decoded', async () => {
        const broken = 'data:image/png;base64,BROKEN'
        jest.mocked(imageCompression.getFilefromDataUrl).mockImplementation(async (data: string) => {
            if (data === broken) throw new TypeError('bad data url')
            return new File([data], 'f')
        })
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const file = saveFile()
        file.saveInfo.splashArt = broken
        const error = await prepare(file).catch((e: unknown) => e) as ImageUploadError
        expect(error).toBeInstanceOf(ImageUploadError)
        expect(error.labels).toEqual(['Splash art'])
    })

    it.each([
        ['shrinks a card wider than the minimum dimension to two thirds', 3300, 2 / 3],
        ['keeps a card narrower than the minimum dimension at full size', 900, 1],
    ])('%s', async (_, width, scale) => {
        const renderThumbnail = jest.mocked((await import('features/cardCreator/utils/image/TurnRefToImg')).renderThumbnail)
        const el = document.createElement('div')
        Object.defineProperty(el, 'scrollWidth', { value: width })
        await createThumbnail({ current: el })
        expect(renderThumbnail).toHaveBeenLastCalledWith(el, expect.objectContaining({ scale }))
    })

    it('returns a thumbnail under the size limit without compressing it again', async () => {
        compress.mockClear()
        encode.mockClear()
        const blob = await createThumbnail(ref)
        expect(await textOf(blob)).toBe(WEBP_HEADER)
        expect(compress).not.toHaveBeenCalled()
        expect(encode).not.toHaveBeenCalled()
    })

    it('encodes the thumbnail as webp when the browser rendered another format', async () => {
        const renderThumbnail = jest.mocked((await import('features/cardCreator/utils/image/TurnRefToImg')).renderThumbnail)
        renderThumbnail.mockResolvedValueOnce(new Blob(['\x89PNG\r\n\x1a\n0000'], { type: 'image/png' }))
        compress.mockClear()
        const blob = await createThumbnail(ref)
        expect(blob.type).toBe('image/webp')
        expect(await textOf(blob)).toBe(`${WEBP_HEADER}encoded`)
        expect(compress).not.toHaveBeenCalled()
    })

    it('compresses a thumbnail over the size limit', async () => {
        const renderThumbnail = jest.mocked((await import('features/cardCreator/utils/image/TurnRefToImg')).renderThumbnail)
        renderThumbnail.mockResolvedValueOnce(new Blob([WEBP_HEADER, new Uint8Array(20 * 1024 * 1024)], { type: 'image/webp' }))
        compress.mockClear()
        compress.mockImplementationOnce(async () => new File([`${WEBP_HEADER}small`], 'c.webp'))
        const blob = await createThumbnail(ref)
        expect(compress).toHaveBeenCalledTimes(1)
        expect(await textOf(blob)).toBe(`${WEBP_HEADER}small`)
    })

    it('reports a failed card preview', async () => {
        const renderThumbnail = jest.mocked((await import('features/cardCreator/utils/image/TurnRefToImg')).renderThumbnail)
        renderThumbnail.mockRejectedValueOnce(new Error('canvas tainted'))
        const error = await createThumbnail(ref).catch((e: unknown) => e) as ImageUploadError
        expect(error).toBeInstanceOf(ImageUploadError)
        expect(error.labels).toEqual([CARD_PREVIEW_LABEL])
    })

    it('does not upload again the images a previous attempt already uploaded', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const file = saveFile()
        const uploaded = {
            [previewKey(`hash-${file.saveInfo.pages[0].id}`)]: { url: 'https://s3/prev.webp', fileId: 'prev' },
            [`${ImagePurpose.SplashArt}:${IMAGE}`]: { url: 'https://s3/done.webp', fileId: 'done' },
            [`${ImagePurpose.SkillImage}:${IMAGE}`]: { url: 'https://s3/skill.webp', fileId: 'skill' },
        }

        const saved = await prepare(file, { uploadCache: uploaded })

        expect(createUploads).not.toHaveBeenCalled()
        expect(saved.previewImg).toBe('https://s3/prev.webp')
        expect(saved.saveInfo.splashArt).toBe('https://s3/done.webp')
    })

    it('reports upload progress per file', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const onProgress = jest.fn()

        await prepare(saveFile(), { onProgress })

        expect(onProgress.mock.calls).toEqual([[0, 3], [1, 3], [2, 3], [3, 3]])
    })

    it('sends each skill with its position as its index, in the same order', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const file = saveFile()

        const prepared = await prepare(file)

        expect(prepared.saveInfo.skillDetails.map(skill => skill.inputId)).toEqual(file.saveInfo.skillDetails.map(skill => skill.inputId))
        expect(prepared.saveInfo.skillDetails.map(skill => (skill as typeof skill & { index?: number }).index)).toEqual([0, 1, 2])
    })

    it('does not mutate the save file', async () => {
        compress.mockImplementation(async () => new File(['x'], 'c.webp'))
        const file = saveFile()
        await prepare(file)
        expect(file.saveInfo.splashArt).toBe(IMAGE)
    })

    describe('page previews', () => {
        const twoPageFile = () => {
            const file = saveFile()
            const pages = [createPage([], { name: 'Cover' }), createPage([], { name: 'Skills' })]
            return { ...file, saveInfo: { ...file.saveInfo, splashArt: '', skillDetails: [], pages } }
        }
        const uploadsOf = (blobs: string[]) => jest.fn(async (items: UploadItem[]) =>
            items.map((item, i) => ({ fileId: `id-${blobs[i]}`, publicUrl: `https://s3/${blobs[i]}.webp`, reused: false })))

        it('uploads one preview per page and puts each url on its page and in the image ids', async () => {
            const file = twoPageFile()
            const [cover, skills] = file.saveInfo.pages
            const upload = uploadsOf(['cover', 'skills'])
            const saved = await prepareCloudSave(file, [
                { pageId: cover.id, hash: 'h1', blob: new Blob(['1']) },
                { pageId: skills.id, hash: 'h2', blob: new Blob(['2']) },
            ], upload)
            expect(upload.mock.calls[0][0].map(item => item.purpose)).toEqual([ImagePurpose.Thumbnail, ImagePurpose.Thumbnail])
            const pages = saved.saveInfo.pages as (typeof cover & { previewImg: string })[]
            expect(pages.map(page => page.previewImg)).toEqual(['https://s3/cover.webp', 'https://s3/skills.webp'])
            expect(saved.previewImg).toBe('https://s3/cover.webp')
            expect(saved.saveInfo.imageIds).toEqual({ 'https://s3/cover.webp': 'id-cover', 'https://s3/skills.webp': 'id-skills' })
        })

        it('skips the upload of a page whose preview is already uploaded and needs no render for it', async () => {
            const file = twoPageFile()
            const [cover, skills] = file.saveInfo.pages
            const upload = uploadsOf(['skills'])
            const saved = await prepareCloudSave(file, [
                { pageId: cover.id, hash: 'same' },
                { pageId: skills.id, hash: 'new', blob: new Blob(['2']) },
            ], upload, { uploadCache: { [previewKey('same')]: { url: 'https://s3/old.webp', fileId: 'old' } } })
            expect(upload.mock.calls[0][0]).toHaveLength(1)
            expect(saved.previewImg).toBe('https://s3/old.webp')
            expect(saved.saveInfo.imageIds).toMatchObject({ 'https://s3/old.webp': 'old' })
        })

        it('uploads pages that look the same once', async () => {
            const file = twoPageFile()
            const [cover, skills] = file.saveInfo.pages
            const upload = uploadsOf(['shared'])
            const saved = await prepareCloudSave(file, [
                { pageId: cover.id, hash: 'same', blob: new Blob(['1']) },
                { pageId: skills.id, hash: 'same', blob: new Blob(['1']) },
            ], upload)
            expect(upload.mock.calls[0][0]).toHaveLength(1)
            expect((saved.saveInfo.pages as { previewImg?: string }[]).map(page => page.previewImg)).toEqual(['https://s3/shared.webp', 'https://s3/shared.webp'])
        })

        it('names the page whose preview was neither rendered nor uploaded', async () => {
            const file = twoPageFile()
            const error = await prepareCloudSave(file, [{ pageId: file.saveInfo.pages[1].id, hash: 'h' }], createUploads).catch((e: unknown) => e) as ImageUploadError
            expect(error.labels).toEqual([`${CARD_PREVIEW_LABEL}: Skills`])
        })
    })
})
