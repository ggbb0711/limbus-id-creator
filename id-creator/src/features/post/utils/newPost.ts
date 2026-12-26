import { z } from "zod"
import { SaveMode } from "features/cardCreator"
import { ITag, getTag } from "./TagList"
import { IPost } from "features/post/types/IPost"
import { PostCardUpdate } from "features/post/types/PostRequests"

export const POST_SAVE_TYPES = ["Identity", "Ego"] as const
export type PostSaveType = typeof POST_SAVE_TYPES[number]

export interface ChosenSave {
    saveId: string | null
    previewUrl: string
    type: PostSaveType
    cardId?: string
    original?: ChosenSave
}

export const isSameSave = (a: ChosenSave, b: ChosenSave) => a.saveId !== null && a.saveId === b.saveId && a.type === b.type

export const chosenSaveKey = (save: ChosenSave) => save.cardId ?? `${save.type}-${save.saveId}`

export const SAVE_MODE_BY_TYPE: Record<PostSaveType, SaveMode> = { Identity: "ID", Ego: "EGO" }

export interface NewPostLimits {
    maxTitleLength: number
    maxImages: number
    maxUserTags: number
}

export interface SlideLimits {
    maxImages: number
    maxSlides: number
}

const newPostSchema = ({ maxTitleLength, maxImages }: NewPostLimits) => {
    const titleMessage = `Post name length must be between 1 and ${maxTitleLength}`
    const imagesMessage = `Post must have between 1 and ${maxImages} images`
    return z.object({
        title: z.string().trim().min(1, titleMessage).max(maxTitleLength, titleMessage),
        saves: z.array(z.unknown()).min(1, imagesMessage).max(maxImages, imagesMessage),
    })
}

export function validateNewPost(post: { title: string, saves: readonly unknown[] }, limits: NewPostLimits): string | null {
    const result = newPostSchema(limits).safeParse(post)
    return result.success ? null : result.error.issues[0].message
}

export type UploadTagsResult = { tags: string[] } | { error: string }

export function buildUploadTags(tags: readonly ITag[], saves: readonly { type: PostSaveType }[], maxUserTags: number): UploadTagsResult {
    const names = [...new Set(tags.map(tag => tag.tagName))]
    POST_SAVE_TYPES.forEach(type => {
        if (saves.some(save => save.type === type) && !names.includes(type)) names.push(type)
    })
    const maxTotal = maxUserTags + 1
    if (names.length > maxTotal) return { error: `Post cannot have more than ${maxTotal} tags (including the Identity/Ego tag)` }
    return { tags: names }
}

export function addChosenSave(saves: readonly ChosenSave[], save: ChosenSave, maxImages: number): readonly ChosenSave[] {
    if (saves.length >= maxImages || saves.some(existing => isSameSave(existing, save))) return saves
    return [...saves, save]
}

export function chosenSavesFromPost(post: IPost): ChosenSave[] {
    const chosen = new Map<string, ChosenSave>()
    for (const { card, imageUrl } of post.slides ?? []) {
        if (card && !chosen.has(card.id)) chosen.set(card.id, { cardId: card.id, saveId: card.saveId ?? null, type: card.type, previewUrl: imageUrl })
    }
    return [...chosen.values()]
}

export const canUpdateSave = (save: ChosenSave) => save.cardId !== undefined && save.saveId !== null

export type ChosenSaveStatus = "kept" | "updating" | "replaced" | "new"

export function chosenSaveStatus(save: ChosenSave): ChosenSaveStatus {
    if (save.cardId) return "kept"
    if (!save.original) return "new"
    return save.original.saveId === save.saveId && save.original.type === save.type ? "updating" : "replaced"
}

const replaceAt = (saves: readonly ChosenSave[], index: number, save: ChosenSave) =>
    saves.map((existing, i) => (i === index ? save : existing))

export function markForUpdate(saves: readonly ChosenSave[], index: number): readonly ChosenSave[] {
    const save = saves[index]
    if (!save || !canUpdateSave(save)) return saves
    return replaceAt(saves, index, { saveId: save.saveId, previewUrl: save.previewUrl, type: save.type, original: save })
}

export function replaceChosenSave(saves: readonly ChosenSave[], index: number, save: ChosenSave): readonly ChosenSave[] {
    const current = saves[index]
    if (!current || saves.some((existing, i) => i !== index && isSameSave(existing, save))) return saves
    const original = current.original ?? (current.cardId ? current : undefined)
    return replaceAt(saves, index, { saveId: save.saveId, previewUrl: save.previewUrl, type: save.type, original })
}

export function undoChosenSave(saves: readonly ChosenSave[], index: number): readonly ChosenSave[] {
    const original = saves[index]?.original
    return original ? replaceAt(saves, index, original) : saves
}

export const canRemoveSave = (saves: readonly ChosenSave[]) => saves.length > 1

export function toCardRequests(saves: readonly ChosenSave[]): PostCardUpdate[] {
    return saves.flatMap((save): PostCardUpdate[] => {
        if (save.cardId) return [{ cardId: save.cardId }]
        return save.saveId ? [{ saveId: save.saveId, type: save.type }] : []
    })
}

const isPostSaveType = (tag: string): tag is PostSaveType => (POST_SAVE_TYPES as readonly string[]).includes(tag)

export function userTagsFromPost(tags: readonly string[]): ITag[] {
    return tags.filter(tag => !isPostSaveType(tag)).flatMap(tag => {
        const known = getTag(tag)
        return known ? [known] : []
    })
}

export interface SavePage {
    id: string
    name: string
    previewUrl: string
}

export interface PickedSave {
    saveId: string
    type: PostSaveType
    name: string
    pages: readonly SavePage[]
}

export interface SlideRef {
    saveId: string
    pageId: string
}

export interface SlidePick {
    saves: readonly PickedSave[]
    slides: readonly SlideRef[]
}

export const EMPTY_PICK: SlidePick = { saves: [], slides: [] }

export const hasSlide = (pick: SlidePick, saveId: string, pageId: string) =>
    pick.slides.some(slide => slide.saveId === saveId && slide.pageId === pageId)

export const slideCountOf = (pick: SlidePick, saveId: string) => pick.slides.filter(slide => slide.saveId === saveId).length

export function savePagesOf(saveInfo: { pages?: readonly { id: string, name: string, previewImg?: string }[] } | undefined): SavePage[] {
    return (saveInfo?.pages ?? []).map(page => ({ id: page.id, name: page.name, previewUrl: page.previewImg ?? "" }))
}

export type PickSaveResult = { pick: SlidePick } | { error: string }

export function pickSave(pick: SlidePick, save: PickedSave, { maxImages, maxSlides }: SlideLimits): PickSaveResult {
    if (pick.saves.some(existing => existing.saveId === save.saveId)) return { error: "This save is already in the post" }
    if (pick.saves.length >= maxImages) return { error: `A post holds at most ${maxImages} saves` }
    const pages = save.pages.filter(page => page.previewUrl)
    if (pages.length === 0) return { error: "This save has no page previews. Open it in the editor and save it again." }
    const room = maxSlides - pick.slides.length
    if (room <= 0) return { error: `A post holds at most ${maxSlides} slides. Hide a page to make room.` }
    const added = pages.slice(0, room).map(page => ({ saveId: save.saveId, pageId: page.id }))
    return { pick: { saves: [...pick.saves, save], slides: [...pick.slides, ...added] } }
}

export function unpickSave(pick: SlidePick, saveId: string): SlidePick {
    return {
        saves: pick.saves.filter(save => save.saveId !== saveId),
        slides: pick.slides.filter(slide => slide.saveId !== saveId),
    }
}

export function toggleSlide(pick: SlidePick, saveId: string, pageId: string, maxSlides: number): SlidePick {
    if (hasSlide(pick, saveId, pageId)) {
        if (slideCountOf(pick, saveId) <= 1) return pick
        return { ...pick, slides: pick.slides.filter(slide => !(slide.saveId === saveId && slide.pageId === pageId)) }
    }
    const page = pick.saves.find(save => save.saveId === saveId)?.pages.find(candidate => candidate.id === pageId)
    if (!page?.previewUrl || pick.slides.length >= maxSlides) return pick
    return { ...pick, slides: [...pick.slides, { saveId, pageId }] }
}

export function moveSlide(pick: SlidePick, from: number, to: number): SlidePick {
    if (from === to || from < 0 || to < 0 || from >= pick.slides.length || to >= pick.slides.length) return pick
    const slides = [...pick.slides]
    const [moved] = slides.splice(from, 1)
    slides.splice(to, 0, moved)
    return { ...pick, slides }
}

export function toCreateRequest(pick: SlidePick) {
    return {
        cards: pick.saves.map(save => ({ saveId: save.saveId, type: save.type })),
        slides: pick.slides.map(slide => ({ saveId: slide.saveId, pageId: slide.pageId })),
    }
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function initialSaveFrom(params: { save?: string | string[], type?: string | string[] }): { saveId: string, type: PostSaveType } | null {
    const { save, type } = params
    if (typeof save !== "string" || !GUID.test(save) || typeof type !== "string" || !isPostSaveType(type)) return null
    return { saveId: save, type }
}
