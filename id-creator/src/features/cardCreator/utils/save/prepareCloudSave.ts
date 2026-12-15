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

export async function createThumbnail(domRef: RefObject<HTMLElement | null>): Promise<Blob> {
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
        throw new ImageUploadError([CARD_PREVIEW_LABEL], [error])
    }
}

export interface PrepareOptions {
    uploadCache?: Record<string, UploadedImage>
    onProgress?: (done: number, total: number) => void
}

export async function prepareCloudSave(
    saveFile: ISaveFile<CardInfo>,
    thumbnail: Blob,
    createUploads: CreateUploads,
    { uploadCache: uploaded = {}, onProgress }: PrepareOptions = {},
): Promise<ISaveFile<CardInfo>> {
    const knownIds = saveFile.saveInfo.imageIds ?? {}
    const images = collectImages(saveFile.saveInfo).filter(image => checkBase64Image(image.url) || !knownIds[image.url])
    const pending = images.filter((image, i) => !uploaded[cacheKey(image)] && images.findIndex(other => cacheKey(other) === cacheKey(image)) === i)
    const needsPreview = !uploaded[CARD_PREVIEW_LABEL]

    const compressed = await Promise.allSettled(
        pending.map(async image => compressImage(await fileOf(image.url), { webp: true, maxSizeMB: maxStoredImageMB(image.purpose) })),
    )
    const failed = compressed.flatMap((result, i) => result.status === "rejected" ? [{ label: pending[i].label, reason: result.reason }] : [])
    if (failed.length > 0) throw new ImageUploadError(failed.map(f => f.label), failed.map(f => f.reason))

    const sources = [...(needsPreview ? [CARD_PREVIEW_LABEL] : []), ...pending.map(cacheKey)]
    const uploads: ImageToUpload[] = [
        ...(needsPreview ? [{ purpose: ImagePurpose.Thumbnail, blob: thumbnail, label: CARD_PREVIEW_LABEL }] : []),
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

    const preview = uploaded[CARD_PREVIEW_LABEL]
    const card = images.reduce((info, image) => image.write(info, uploaded[cacheKey(image)].url), saveFile.saveInfo)
    const idByUrl: Record<string, string> = { ...knownIds, ...Object.fromEntries(images.map(image => [uploaded[cacheKey(image)].url, uploaded[cacheKey(image)].fileId])) }
    const imageIds = Object.fromEntries([
        [preview.url, preview.fileId],
        ...collectImages(card).map(image => [image.url, idByUrl[image.url]]),
    ])
    const skillDetails = card.skillDetails.map((skill, index) => ({ ...skill, index }))
    return { ...saveFile, previewImg: preview.url, saveInfo: { ...card, skillDetails, imageIds } }
}
