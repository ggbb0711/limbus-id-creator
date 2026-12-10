import { RefObject } from "react"
import { ImagePurpose, STATIC_IMAGE_PREFIX, maxStoredImageMB } from "config/imageUpload"
import { CardInfo } from "features/cardCreator/types/CardInfo"
import { ICardInfoBase } from "features/cardCreator/types/ICardInfoBase"
import { readSkillImage, skillImagePurpose, writeSkillImage } from "features/cardCreator/skills/skillData"
import checkBase64Image from "features/cardCreator/utils/image/checkBase64Image"
import { ISaveFile } from "features/cardCreator/types/ISaveFile"
import { compressImage, dataUrlToFile } from "utils/image/compressImage"
import { CreateUploads, ImageToUpload, ImageUploadError, uploadImages } from "utils/image/uploadImages"

export const CARD_PREVIEW_LABEL = "Card preview"

interface CardImage {
    url: string
    purpose: ImagePurpose
    label: string
    write: <T extends ICardInfoBase>(info: T, url: string) => T
}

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

async function createThumbnail(domRef: RefObject<HTMLElement | null>): Promise<Blob> {
    const { default: TurnRefToImg } = await import("features/cardCreator/utils/image/TurnRefToImg")
    return compressImage(await dataUrlToFile(await TurnRefToImg(domRef)), { webp: true, resize: true, maxSizeMB: maxStoredImageMB(ImagePurpose.Thumbnail) })
}

export async function prepareCloudSave(
    saveFile: ISaveFile<CardInfo>,
    domRef: RefObject<HTMLElement | null>,
    createUploads: CreateUploads,
): Promise<ISaveFile<CardInfo>> {
    const saveData = { ...saveFile, saveTime: new Date().toISOString() }
    const knownIds = saveData.saveInfo.imageIds ?? {}
    const images = collectImages(saveData.saveInfo).filter(image => checkBase64Image(image.url) || !knownIds[image.url])

    const [thumbnail, ...compressed] = await Promise.allSettled([
        createThumbnail(domRef),
        ...images.map(async image => compressImage(await fileOf(image.url), { webp: true, maxSizeMB: maxStoredImageMB(image.purpose) })),
    ])

    const uploads: ImageToUpload[] = []
    const failed: { label: string, reason: unknown }[] = []
    if (thumbnail.status === "fulfilled") uploads.push({ purpose: ImagePurpose.Thumbnail, blob: thumbnail.value, label: CARD_PREVIEW_LABEL })
    else failed.push({ label: CARD_PREVIEW_LABEL, reason: thumbnail.reason })
    compressed.forEach((result, i) => {
        const { purpose, label } = images[i]
        if (result.status === "fulfilled") uploads.push({ purpose, blob: result.value, label })
        else failed.push({ label, reason: result.reason })
    })
    if (failed.length > 0) throw new ImageUploadError(failed.map(f => f.label), failed.map(f => f.reason))

    const [preview, ...uploaded] = await uploadImages(uploads, createUploads)
    const card = images.reduce((info, image, i) => image.write(info, uploaded[i].url), saveData.saveInfo)
    const idByUrl: Record<string, string> = { ...knownIds, ...Object.fromEntries(uploaded.map(image => [image.url, image.fileId])) }
    const imageIds = Object.fromEntries([
        [preview.url, preview.fileId],
        ...collectImages(card).map(image => [image.url, idByUrl[image.url]]),
    ])
    return { ...saveData, previewImg: preview.url, saveInfo: { ...card, imageIds } }
}
