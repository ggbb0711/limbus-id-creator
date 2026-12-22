import { RefObject } from "react"
import { ImagePurpose, STATIC_IMAGE_PREFIX, maxStoredImageMB } from "config/imageUpload"
import { CardInfo } from "features/cardCreator/types/CardInfo"
import { ICardInfoBase } from "features/cardCreator/types/ICardInfoBase"
import { readSkillImage, skillImagePurpose, writeSkillImage } from "features/cardCreator/skills/skillData"
import checkBase64Image from "features/cardCreator/utils/image/checkBase64Image"
import { ISaveFile } from "features/cardCreator/types/ISaveFile"
import { compressImage, dataUrlToFile, ensureWebp, scaledMaxDimension } from "utils/image/compressImage"
import { appConfig } from "config/env.client"
import { CreateUploads, ImageToUpload, ImageUploadError, UploadedImage, uploadImages } from "utils/image/uploadImages"

export const CARD_PREVIEW_LABEL = "Card preview"

export interface PagePreview {
    pageId: string
    hash: string
    blob?: Blob
}

export const previewKey = (hash: string) => `preview:${hash}`

interface CardImage {
    url: string
    purpose: ImagePurpose
    label: string
    write: <T extends ICardInfoBase>(info: T, url: string) => T
}

const cacheKey = (image: CardImage) => `${image.purpose}:${image.url}`

const isStaticImage = (url: string) => url === "" || url.startsWith(STATIC_IMAGE_PREFIX)

function collectImages(info: ICardInfoBase): CardImage[] {
    const images: CardImage[] = [
        { url: info.sinnerIcon, purpose: ImagePurpose.SinnerIcon, label: "Sinner icon", write: (card, url) => ({ ...card, sinnerIcon: url }) },
        { url: info.splashArt, purpose: ImagePurpose.SplashArt, label: "Splash art", write: (card, url) => ({ ...card, splashArt: url }) },
    ]
    info.skillDetails.forEach((skill, index) => {
        const image = readSkillImage(skill)
        const purpose = skillImagePurpose(skill)
        if (image === undefined || !purpose) return
        images.push({
            url: image,
            purpose,
            label: `Skill ${index + 1} image`,
            write: (card, url) => ({ ...card, skillDetails: card.skillDetails.map((s, i) => i === index ? writeSkillImage(s, url) : s) }),
        })
    })
    return images.filter(image => !isStaticImage(image.url))
}

async function fileOf(url: string): Promise<File> {
    if (checkBase64Image(url)) return dataUrlToFile(url)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Couldn't download ${url}: status ${response.status}`)
    return new File([await response.blob()], "image")
}

export async function createThumbnail(domRef: RefObject<HTMLElement | null>, label = CARD_PREVIEW_LABEL): Promise<Blob> {
    try {
        const el = domRef.current
        if (!el) throw new Error("The card preview is not on the page")
        const { renderThumbnail } = await import("features/cardCreator/utils/image/TurnRefToImg")
        const width = el.scrollWidth || 1
        const blob = await ensureWebp(await renderThumbnail(el, { scale: Math.min(1, scaledMaxDimension(width) / width), quality: appConfig.image.webpQuality }))
        const maxSizeMB = maxStoredImageMB(ImagePurpose.Thumbnail)
        if (blob.size <= maxSizeMB * 1024 * 1024) return blob
        return await compressImage(new File([blob], "thumbnail.webp", { type: blob.type }), { webp: true, maxSizeMB })
    } catch (error) {
        throw new ImageUploadError([label], [error])
    }
}

export interface PrepareOptions {
    uploadCache?: Record<string, UploadedImage>
    onProgress?: (done: number, total: number) => void
}

export async function prepareCloudSave(
    saveFile: ISaveFile<CardInfo>,
    previews: readonly PagePreview[],
    createUploads: CreateUploads,
    { uploadCache: uploaded = {}, onProgress }: PrepareOptions = {},
): Promise<ISaveFile<CardInfo>> {
    const knownIds = saveFile.saveInfo.imageIds ?? {}
    const images = collectImages(saveFile.saveInfo).filter(image => checkBase64Image(image.url) || !knownIds[image.url])
    const pending = images.filter((image, i) => !uploaded[cacheKey(image)] && images.findIndex(other => cacheKey(other) === cacheKey(image)) === i)
    const pageNames = new Map(saveFile.saveInfo.pages.map(page => [page.id, page.name]))
    const pendingPreviews = previews.filter((preview, i) => !uploaded[previewKey(preview.hash)] && previews.findIndex(other => other.hash === preview.hash) === i)
    const missing = pendingPreviews.filter(preview => !preview.blob)
    if (missing.length > 0) throw new ImageUploadError(missing.map(preview => `${CARD_PREVIEW_LABEL}: ${pageNames.get(preview.pageId)}`), missing.map(() => new Error("The page preview was not rendered")))

    const compressed = await Promise.allSettled(
        pending.map(async image => compressImage(await fileOf(image.url), { webp: true, maxSizeMB: maxStoredImageMB(image.purpose) })),
    )
    const failed = compressed.flatMap((result, i) => result.status === "rejected" ? [{ label: pending[i].label, reason: result.reason }] : [])
    if (failed.length > 0) throw new ImageUploadError(failed.map(f => f.label), failed.map(f => f.reason))

    const sources = [...pendingPreviews.map(preview => previewKey(preview.hash)), ...pending.map(cacheKey)]
    const uploads: ImageToUpload[] = [
        ...pendingPreviews.map(preview => ({ purpose: ImagePurpose.Thumbnail, blob: preview.blob as Blob, label: `${CARD_PREVIEW_LABEL}: ${pageNames.get(preview.pageId)}` })),
        ...pending.map((image, i) => ({ purpose: image.purpose, blob: (compressed[i] as PromiseFulfilledResult<Blob>).value, label: image.label })),
    ]
    let done = 0
    onProgress?.(done, uploads.length)
    await uploadImages(uploads, createUploads, {
        onUploaded: (index, image) => {
            uploaded[sources[index]] = image
            onProgress?.(++done, uploads.length)
        },
    })

    const previewOf = new Map(previews.map(preview => [preview.pageId, uploaded[previewKey(preview.hash)]]))
    const card = images.reduce((info, image) => image.write(info, uploaded[cacheKey(image)].url), saveFile.saveInfo)
    const idByUrl: Record<string, string> = { ...knownIds, ...Object.fromEntries(images.map(image => [uploaded[cacheKey(image)].url, uploaded[cacheKey(image)].fileId])) }
    const pageImages = [...previewOf.values()].filter(image => image !== undefined)
    const imageIds = Object.fromEntries([
        ...pageImages.map(image => [image.url, image.fileId]),
        ...collectImages(card).map(image => [image.url, idByUrl[image.url]]),
    ])
    const skillDetails = card.skillDetails.map((skill, index) => ({ ...skill, index }))
    const pages = card.pages.map(page => ({ ...page, previewImg: previewOf.get(page.id)?.url ?? "" }))
    return { ...saveFile, previewImg: pages[0]?.previewImg ?? "", saveInfo: { ...card, skillDetails, pages, imageIds } }
}
