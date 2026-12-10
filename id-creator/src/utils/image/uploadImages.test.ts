import { ImagePurpose, MAX_STORED_IMAGE_BYTES } from 'config/imageUpload'
import { ImageUploadError, UploadItem, UploadTicket, uploadImages } from './uploadImages'

const image = (content: string, purpose = ImagePurpose.SkillImage, label = content) => ({ purpose, blob: new Blob([content]), label })

const issueAll = jest.fn(async (items: UploadItem[]): Promise<UploadTicket[]> =>
    items.map((item, i) => ({ fileId: `f${i}`, publicUrl: `https://s3/img/${i}.webp`, reused: false, post: { url: 'https://s3', fields: { key: `img/${i}.webp` } } })))

describe('uploadImages', () => {
    beforeEach(() => issueAll.mockClear())

    it('uploads each image and returns its public url and file id in the same order', async () => {
        const send = jest.fn(async () => undefined)

        const urls = await uploadImages([image('a'), image('b', ImagePurpose.SplashArt)], issueAll, { send, retryDelayMs: 0 })

        expect(urls).toEqual([{ url: 'https://s3/img/0.webp', fileId: 'f0' }, { url: 'https://s3/img/1.webp', fileId: 'f1' }])
        expect(issueAll.mock.calls[0][0]).toEqual([
            { purpose: ImagePurpose.SkillImage, size: 1, sha256: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb' },
            { purpose: ImagePurpose.SplashArt, size: 1, sha256: '3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d' },
        ])
        expect(send).toHaveBeenCalledTimes(2)
    })

    it('asks for one upload per identical image and gives every copy the same url', async () => {
        const send = jest.fn(async () => undefined)

        const urls = await uploadImages([image('same', ImagePurpose.SkillImage, 'Skill 1'), image('same', ImagePurpose.SkillImage, 'Skill 2')], issueAll, { send, retryDelayMs: 0 })

        expect(issueAll.mock.calls[0][0]).toHaveLength(1)
        expect(send).toHaveBeenCalledTimes(1)
        expect(urls).toEqual([{ url: 'https://s3/img/0.webp', fileId: 'f0' }, { url: 'https://s3/img/0.webp', fileId: 'f0' }])
    })

    it('skips sending an image the server already has', async () => {
        const send = jest.fn(async () => undefined)
        const reuse = jest.fn(async () => [{ fileId: 'old', publicUrl: 'https://s3/img/old.webp', reused: true }])

        expect(await uploadImages([image('a')], reuse, { send, retryDelayMs: 0 })).toEqual([{ url: 'https://s3/img/old.webp', fileId: 'old' }])
        expect(send).not.toHaveBeenCalled()
    })

    it('retries a failed upload before giving up', async () => {
        const send = jest.fn().mockRejectedValueOnce(new Error('reset')).mockResolvedValue(undefined)

        await uploadImages([image('a')], issueAll, { send, retryDelayMs: 0 })

        expect(send).toHaveBeenCalledTimes(2)
    })

    it('names every image that could not be uploaded after its retries', async () => {
        const send = jest.fn(async (post: { fields: Record<string, string> }) => {
            if (post.fields.key === 'img/1.webp') throw new Error('403')
        })

        const error = await uploadImages([image('a', ImagePurpose.SkillImage, 'Skill 1'), image('b', ImagePurpose.SplashArt, 'Splash art')], issueAll, { send, retryDelayMs: 0 })
            .catch((e: unknown) => e) as ImageUploadError

        expect(error).toBeInstanceOf(ImageUploadError)
        expect(error.labels).toEqual(['Splash art'])
        expect(send.mock.calls.filter(([post]) => post.fields.key === 'img/1.webp')).toHaveLength(3)
    })

    it('names an image that is still too large after compression without asking the server', async () => {
        const huge = { purpose: ImagePurpose.UserIcon, blob: new Blob([new Uint8Array(MAX_STORED_IMAGE_BYTES[ImagePurpose.UserIcon] + 1)]), label: 'Profile picture' }

        const error = await uploadImages([image('a'), huge], issueAll).catch((e: unknown) => e) as ImageUploadError

        expect(error.labels).toEqual(['Profile picture'])
        expect(issueAll).not.toHaveBeenCalled()
    })

    it('does not ask the server for anything when there are no images', async () => {
        expect(await uploadImages([], issueAll)).toEqual([])
        expect(issueAll).not.toHaveBeenCalled()
    })
})

describe('uploadImages limits and progress', () => {
    it('sends at most 4 images at the same time', async () => {
        let running = 0
        let peak = 0
        const send = jest.fn(async () => {
            running++
            peak = Math.max(peak, running)
            await new Promise(resolve => setTimeout(resolve, 0))
            running--
        })

        await uploadImages(['a', 'b', 'c', 'd', 'e', 'f'].map(content => image(content)), issueAll, { send, retryDelayMs: 0 })

        expect(send).toHaveBeenCalledTimes(6)
        expect(peak).toBe(4)
    })

    it('reports each image that finished even when another one fails', async () => {
        const send = jest.fn(async (post: { fields: Record<string, string> }) => {
            if (post.fields.key === 'img/1.webp') throw new Error('403')
        })
        const onUploaded = jest.fn()

        await uploadImages([image('a'), image('b')], issueAll, { send, retryDelayMs: 0, onUploaded }).catch(() => undefined)

        expect(onUploaded).toHaveBeenCalledTimes(1)
        expect(onUploaded).toHaveBeenCalledWith(0, { url: 'https://s3/img/0.webp', fileId: 'f0' })
    })
})
