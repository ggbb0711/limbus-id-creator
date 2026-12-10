import { ImagePurpose, MAX_STORED_IMAGE_BYTES } from "config/imageUpload"

export interface UploadItem {
    purpose: ImagePurpose
    size: number
    sha256: string
}

export interface PresignedPost {
    url: string
    fields: Record<string, string>
}

export interface UploadTicket {
    fileId: string
    publicUrl: string
    reused: boolean
    post?: PresignedPost
}

export interface ImageToUpload {
    purpose: ImagePurpose
    blob: Blob
    label: string
}

export interface UploadedImage {
    url: string
    fileId: string
}

export type CreateUploads = (items: UploadItem[]) => Promise<UploadTicket[]>
export type SendToStorage = (post: PresignedPost, blob: Blob) => Promise<void>

export class ImageUploadError extends Error {
    override name = "ImageUploadError"

    constructor(public readonly labels: string[], public readonly causes: unknown[]) {
        super(`Couldn't process: ${labels.join(", ")}`)
    }
}

const UPLOAD_ATTEMPTS = 3
const UPLOAD_CONCURRENCY = 4

export interface UploadOptions {
    send?: SendToStorage
    retryDelayMs?: number
    onUploaded?: (index: number, image: UploadedImage) => void
}

async function sha256Of(blob: Blob): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
}

export async function sendToStorage(post: PresignedPost, blob: Blob): Promise<void> {
    const form = new FormData()
    Object.entries(post.fields).forEach(([name, value]) => form.append(name, value))
    form.append("file", blob)
    const response = await fetch(post.url, { method: "POST", body: form })
    if (!response.ok) throw new Error(`Image storage rejected the upload with status ${response.status}`)
}

async function withRetry(task: () => Promise<void>, retryDelayMs: number): Promise<void> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await task()
        } catch (error) {
            if (attempt >= UPLOAD_ATTEMPTS) throw error
            await new Promise(resolve => setTimeout(resolve, retryDelayMs * 2 ** (attempt - 1)))
        }
    }
}

async function settleWithLimit<T>(tasks: (() => Promise<T>)[], limit: number): Promise<PromiseSettledResult<T>[]> {
    const results: PromiseSettledResult<T>[] = new Array(tasks.length)
    let next = 0
    async function worker() {
        while (next < tasks.length) {
            const index = next++
            try {
                results[index] = { status: "fulfilled", value: await tasks[index]() }
            } catch (reason) {
                results[index] = { status: "rejected", reason }
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker))
    return results
}

export async function uploadImages(
    images: readonly ImageToUpload[],
    createUploads: CreateUploads,
    { send = sendToStorage, retryDelayMs = 500, onUploaded }: UploadOptions = {},
): Promise<UploadedImage[]> {
    if (images.length === 0) return []
    const tooLarge = images.filter(image => image.blob.size > MAX_STORED_IMAGE_BYTES[image.purpose])
    if (tooLarge.length > 0) {
        throw new ImageUploadError(tooLarge.map(image => image.label), tooLarge.map(image => new Error(`${image.blob.size} bytes is over the ${image.purpose} limit`)))
    }
    const hashes = await Promise.all(images.map(image => sha256Of(image.blob)))
    const keys = images.map((image, i) => `${image.purpose}:${hashes[i]}`)
    const firstIndexByKey = new Map<string, number>()
    keys.forEach((key, i) => { if (!firstIndexByKey.has(key)) firstIndexByKey.set(key, i) })
    const unique = [...firstIndexByKey.values()]

    const tickets = await createUploads(unique.map(i => ({ purpose: images[i].purpose, size: images[i].blob.size, sha256: hashes[i] })))
    const results = await settleWithLimit(unique.map((imageIndex, i) => async () => {
        const post = tickets[i].post
        if (post) await withRetry(() => send(post, images[imageIndex].blob), retryDelayMs)
        const uploaded = { url: tickets[i].publicUrl, fileId: tickets[i].fileId }
        keys.forEach((key, index) => { if (key === keys[imageIndex]) onUploaded?.(index, uploaded) })
    }), UPLOAD_CONCURRENCY)

    const failedKeys = new Map<string, unknown>()
    results.forEach((result, i) => { if (result.status === "rejected") failedKeys.set(keys[unique[i]], result.reason) })
    if (failedKeys.size > 0) {
        const failed = images.filter((_, i) => failedKeys.has(keys[i]))
        throw new ImageUploadError(failed.map(image => image.label), [...failedKeys.values()])
    }

    const uploadedByKey = new Map(unique.map((imageIndex, i) => [keys[imageIndex], { url: tickets[i].publicUrl, fileId: tickets[i].fileId }]))
    return keys.map(key => uploadedByKey.get(key) ?? { url: "", fileId: "" })
}
