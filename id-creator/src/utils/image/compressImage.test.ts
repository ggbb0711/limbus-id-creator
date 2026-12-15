import imageCompression from 'browser-image-compression'
import { appConfig } from 'config/env.client'
import getImageDimensions from 'utils/image/getImageDimensions'
import encodeWebp from '@jsquash/webp/encode'
import { compressAndReadImage, compressImage, dataUrlToFile, ensureWebp, scaledMaxDimension } from './compressImage'

jest.mock('browser-image-compression', () => Object.assign(jest.fn(), { getFilefromDataUrl: jest.fn(), getDataUrlFromFile: jest.fn() }))
jest.mock('utils/image/getImageDimensions', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@jsquash/webp/encode', () => ({ __esModule: true, default: jest.fn() }))

const compress = jest.mocked(imageCompression)
const dimensions = jest.mocked(getImageDimensions)
const encode = jest.mocked(encodeWebp)
const webpBytes = new Uint8Array([...'RIFF'].map(c => c.charCodeAt(0)).concat([1, 0, 0, 0], [...'WEBPVP8 '].map(c => c.charCodeAt(0))))
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
const file = new File(['x'], 'in.png', { type: 'image/png' })
const output = new File(['y'], 'out.png')
const webpOutput = new File([webpBytes], 'out.webp', { type: 'image/webp' })
const pixels = { data: new Uint8ClampedArray(4), width: 1, height: 1 } as ImageData
const drawImage = jest.fn()
const close = jest.fn()

const bytesOf = async (blob: Blob) => Array.from(new Uint8Array(await blob.arrayBuffer()))

beforeEach(() => {
    compress.mockReset().mockResolvedValue(output)
    dimensions.mockReset().mockResolvedValue({ width: 900, height: 600 })
    encode.mockReset().mockResolvedValue(webpBytes.buffer)
    drawImage.mockReset()
    close.mockReset()
    globalThis.createImageBitmap = jest.fn(async () => ({ width: 1, height: 1, close }) as unknown as ImageBitmap)
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, getImageData: () => pixels } as unknown as CanvasRenderingContext2D)
})

afterEach(() => jest.restoreAllMocks())

describe('ensureWebp', () => {
    it('returns a blob that is already webp without encoding it', async () => {
        const blob = new Blob([webpBytes], { type: 'image/png' })
        expect(await ensureWebp(blob)).toBe(blob)
        expect(encode).not.toHaveBeenCalled()
    })

    it.each([
        ['a png', pngBytes],
        ['a blob shorter than the header', new Uint8Array([0x52, 0x49])],
    ])('encodes %s as webp with the configured quality', async (_, bytes) => {
        const result = await ensureWebp(new Blob([bytes], { type: 'image/webp' }))
        expect(result.type).toBe('image/webp')
        expect(await bytesOf(result)).toEqual(Array.from(webpBytes))
        expect(encode).toHaveBeenCalledWith(pixels, { quality: appConfig.image.webpQuality * 100 })
        expect(close).toHaveBeenCalled()
    })

    it('rejects when the encoder fails', async () => {
        encode.mockRejectedValue(new Error('Encoding error.'))
        await expect(ensureWebp(new Blob([pngBytes]))).rejects.toThrow('Encoding error.')
    })

    it('rejects when the image cannot be decoded', async () => {
        globalThis.createImageBitmap = jest.fn(async () => { throw new Error('decode failed') })
        await expect(ensureWebp(new Blob([pngBytes]))).rejects.toThrow('decode failed')
        expect(encode).not.toHaveBeenCalled()
    })
})

describe('scaledMaxDimension', () => {
    it('never goes below the configured minimum', () => {
        expect(scaledMaxDimension(900)).toBe(appConfig.image.compressMinDimension)
    })

    it('uses two thirds of large widths, rounded down', () => {
        expect(scaledMaxDimension(6001)).toBe(4000)
    })
})

describe('compressImage', () => {
    it('keeps the format and size by default', async () => {
        expect(await compressImage(file)).toBe(output)
        expect(compress).toHaveBeenCalledWith(file, { maxSizeMB: appConfig.image.compressMaxSizeMB, useWebWorker: true })
        expect(dimensions).not.toHaveBeenCalled()
    })

    it('converts to webp with the configured quality', async () => {
        compress.mockResolvedValue(webpOutput)
        await compressImage(file, { webp: true })
        expect(compress.mock.calls[0][1]).toMatchObject({ fileType: 'image/webp', initialQuality: appConfig.image.webpQuality })
        expect(compress.mock.calls[0][1]).not.toHaveProperty('maxWidthOrHeight')
        expect(encode).not.toHaveBeenCalled()
    })

    it('encodes webp itself when the browser returned another format', async () => {
        compress.mockResolvedValue(new File([pngBytes], 'out.webp', { type: 'image/png' }))
        const result = await compressImage(file, { webp: true })
        expect(result.type).toBe('image/webp')
        expect(await bytesOf(result)).toEqual(Array.from(webpBytes))
    })

    it('never encodes webp when webp is not asked for', async () => {
        await compressImage(file)
        expect(encode).not.toHaveBeenCalled()
    })

    it('resizes based on the image width', async () => {
        dimensions.mockResolvedValue({ width: 6000, height: 100 })
        await compressImage(file, { resize: true })
        expect(compress.mock.calls[0][1]).toMatchObject({ maxWidthOrHeight: 4000 })
    })

    it('rejects when the image cannot be measured', async () => {
        dimensions.mockRejectedValue(new Error('corrupt'))
        await expect(compressImage(file, { resize: true })).rejects.toThrow('corrupt')
        expect(compress).not.toHaveBeenCalled()
    })
})

describe('dataUrlToFile', () => {
    it('delegates to the library', async () => {
        jest.mocked(imageCompression.getFilefromDataUrl).mockResolvedValue(output)
        expect(await dataUrlToFile('data:image/png;base64,AAAA')).toBe(output)
        expect(imageCompression.getFilefromDataUrl).toHaveBeenCalledWith('data:image/png;base64,AAAA', 'image')
    })

    it('rejects instead of throwing for a malformed url', async () => {
        jest.mocked(imageCompression.getFilefromDataUrl).mockRejectedValue(new TypeError('bad'))
        await expect(dataUrlToFile('nope')).rejects.toThrow('bad')
    })
})

describe('compressAndReadImage', () => {
    it('resizes, compresses and reads the result as a data url', async () => {
        jest.mocked(imageCompression.getDataUrlFromFile).mockResolvedValue('data:image/png;base64,ZZZ')
        expect(await compressAndReadImage(file)).toBe('data:image/png;base64,ZZZ')
        expect(compress.mock.calls[0][1]).toHaveProperty('maxWidthOrHeight')
        expect(compress.mock.calls[0][1]).not.toHaveProperty('fileType')
        expect(imageCompression.getDataUrlFromFile).toHaveBeenCalledWith(output)
    })
})
