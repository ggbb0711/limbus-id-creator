import { appConfig } from "config/env.client"
import getImageDimensions from "utils/image/getImageDimensions"

interface CompressOptions {
    webp?: boolean
    resize?: boolean
    maxSizeMB?: number
}

const loadImageCompression = async () => (await import("browser-image-compression")).default
const loadFileTypeDetector = async () => (await import("file-type")).fileTypeFromBuffer
const loadWebpEncoder = async () => (await import("@jsquash/webp/encode")).default

const WEBP_TYPE = "image/webp"
const FILE_TYPE_SAMPLE_BYTES = 4100

async function isWebp(blob: Blob): Promise<boolean> {
    const detectFileType = await loadFileTypeDetector()
    const fileType = await detectFileType(new Uint8Array(await blob.slice(0, FILE_TYPE_SAMPLE_BYTES).arrayBuffer()))
    return fileType?.mime === WEBP_TYPE
}

async function toImageData(blob: Blob): Promise<ImageData> {
    const bitmap = await createImageBitmap(blob)
    try {
        const canvas = document.createElement("canvas")
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const context = canvas.getContext("2d")
        if (!context) throw new Error("Canvas is not available to convert the image to webp")
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height)
    } finally {
        bitmap.close()
    }
}

export async function ensureWebp(blob: Blob): Promise<Blob> {
    if (await isWebp(blob)) return blob
    const [encode, pixels] = await Promise.all([loadWebpEncoder(), toImageData(blob)])
    return new Blob([await encode(pixels, { quality: appConfig.image.webpQuality * 100 })], { type: WEBP_TYPE })
}

export const scaledMaxDimension = (width: number) =>
    Math.max(appConfig.image.compressMinDimension, Math.floor(width * (2 / 3)))

export async function compressImage(file: File, { webp = false, resize = false, maxSizeMB = appConfig.image.compressMaxSizeMB }: CompressOptions = {}): Promise<File> {
    const [imageCompression, maxWidthOrHeight] = await Promise.all([
        loadImageCompression(),
        resize ? getImageDimensions(file).then(({ width }) => scaledMaxDimension(width)) : undefined,
    ])
    const compressed = await imageCompression(file, {
        maxSizeMB,
        useWebWorker: true,
        ...(webp ? { fileType: WEBP_TYPE, initialQuality: appConfig.image.webpQuality } : {}),
        ...(maxWidthOrHeight ? { maxWidthOrHeight } : {}),
    })
    if (!webp) return compressed
    const encoded = await ensureWebp(compressed)
    return encoded === compressed ? compressed : new File([encoded], compressed.name, { type: WEBP_TYPE })
}

export const dataUrlToFile = async (dataUrl: string): Promise<File> =>
    (await loadImageCompression()).getFilefromDataUrl(dataUrl, "image")

export const fileToDataUrl = async (file: File): Promise<string> =>
    (await loadImageCompression()).getDataUrlFromFile(file)

export const compressAndReadImage = async (file: File): Promise<string> =>
    fileToDataUrl(await compressImage(file, { resize: true }))
