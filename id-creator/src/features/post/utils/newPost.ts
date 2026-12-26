import { z } from "zod"
import { SaveMode } from "features/cardCreator"
import { ITag, getTag } from "./TagList"
import { IPost } from "features/post/types/IPost"
import { IUpdatePostBody, PostCardUpdate, PostSlideUpdate } from "features/post/types/PostRequests"

export const POST_SAVE_TYPES = ["Identity", "Ego"] as const
export type PostSaveType = typeof POST_SAVE_TYPES[number]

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
    key: string
    saveId: string | null
    cardId?: string
    type: PostSaveType
    name: string
    pages: readonly SavePage[]
    original?: PickedSave
}

export interface SlideRef {
    key: string
    pageId: string
}

export interface SlidePick {
    saves: readonly PickedSave[]
    slides: readonly SlideRef[]
}

export const EMPTY_PICK: SlidePick = { saves: [], slides: [] }

export const hasSlide = (pick: SlidePick, key: string, pageId: string) =>
    pick.slides.some(slide => slide.key === key && slide.pageId === pageId)

export const slideCountOf = (pick: SlidePick, key: string) => pick.slides.filter(slide => slide.key === key).length

export const isKeptCard = (save: PickedSave) => save.cardId !== undefined && save.original === undefined

export const canRefreshSave = (save: PickedSave) => save.cardId !== undefined && save.saveId !== null && save.original === undefined

export function savePagesOf(saveInfo: { pages?: readonly { id: string, name: string, previewImg?: string }[] } | undefined): SavePage[] {
    return (saveInfo?.pages ?? []).map(page => ({ id: page.id, name: page.name, previewUrl: page.previewImg ?? "" }))
}

export const newPickedSave = (saveId: string, type: PostSaveType, name: string, pages: readonly SavePage[]): PickedSave =>
    ({ key: saveId, saveId, type, name, pages })

export type PickSaveResult = { pick: SlidePick } | { error: string }

const NO_PREVIEWS = "This save has no page previews. Open it in the editor and save it again."

const startPage = (pages: readonly SavePage[], pageId?: string) =>
    pages.find(page => page.id === pageId && page.previewUrl) ?? pages.find(page => page.previewUrl)

export function pickSave(pick: SlidePick, save: PickedSave, { maxImages, maxSlides }: SlideLimits, pageId?: string): PickSaveResult {
    if (pick.saves.some(existing => existing.saveId !== null && existing.saveId === save.saveId)) return { error: "This save is already in the post" }
    if (pick.saves.length >= maxImages) return { error: `A post holds at most ${maxImages} saves` }
    const page = startPage(save.pages, pageId)
    if (!page) return { error: NO_PREVIEWS }
    if (pick.slides.length >= maxSlides) return { error: `A post holds at most ${maxSlides} slides. Hide a page to make room.` }
    return { pick: { saves: [...pick.saves, save], slides: [...pick.slides, { key: save.key, pageId: page.id }] } }
}

export function unpickSave(pick: SlidePick, key: string): SlidePick {
    return {
        saves: pick.saves.filter(save => save.key !== key),
        slides: pick.slides.filter(slide => slide.key !== key),
    }
}

export function toggleSlide(pick: SlidePick, key: string, pageId: string, maxSlides: number): SlidePick {
    if (hasSlide(pick, key, pageId)) {
        if (slideCountOf(pick, key) <= 1) return pick
        return { ...pick, slides: pick.slides.filter(slide => !(slide.key === key && slide.pageId === pageId)) }
    }
    const page = pick.saves.find(save => save.key === key)?.pages.find(candidate => candidate.id === pageId)
    if (!page?.previewUrl || pick.slides.length >= maxSlides) return pick
    return { ...pick, slides: [...pick.slides, { key, pageId }] }
}

export function moveSlide(pick: SlidePick, from: number, to: number): SlidePick {
    if (from === to || from < 0 || to < 0 || from >= pick.slides.length || to >= pick.slides.length) return pick
    const slides = [...pick.slides]
    const [moved] = slides.splice(from, 1)
    slides.splice(to, 0, moved)
    return { ...pick, slides }
}

function replaceSave(pick: SlidePick, next: PickedSave, maxSlides: number): SlidePick {
    const ids = new Set(next.pages.filter(page => page.previewUrl).map(page => page.id))
    const slides = pick.slides.filter(slide => slide.key !== next.key || ids.has(slide.pageId))
    const first = startPage(next.pages)
    const kept = slides.some(slide => slide.key === next.key)
    return {
        saves: pick.saves.map(save => (save.key === next.key ? next : save)),
        slides: kept || !first || slides.length >= maxSlides ? slides : [...slides, { key: next.key, pageId: first.id }],
    }
}

export function refreshSave(pick: SlidePick, key: string, latest: { name: string, pages: readonly SavePage[] }, maxSlides: number): PickSaveResult {
    const save = pick.saves.find(candidate => candidate.key === key)
    if (!save || !canRefreshSave(save)) return { pick }
    if (!startPage(latest.pages)) return { error: NO_PREVIEWS }
    return { pick: replaceSave(pick, { ...save, name: latest.name, pages: latest.pages, original: save }, maxSlides) }
}

export function undoRefresh(pick: SlidePick, key: string, maxSlides: number): SlidePick {
    const original = pick.saves.find(save => save.key === key)?.original
    return original ? replaceSave(pick, original, maxSlides) : pick
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

function snapshotPageNames(snapshot: unknown): Map<string, string> {
    const pages = isRecord(snapshot) && Array.isArray(snapshot.pages) ? snapshot.pages : []
    return new Map(pages.filter(isRecord).flatMap(page => (typeof page.id === "string" && typeof page.name === "string" ? [[page.id, page.name] as const] : [])))
}

const snapshotName = (snapshot: unknown) => (isRecord(snapshot)
    ? [snapshot.title, snapshot.name].filter((part): part is string => typeof part === "string" && part.trim() !== "").join(" ")
    : "")

export function pickFromPost(post: IPost): SlidePick {
    const saves = new Map<string, PickedSave>()
    const slides: SlideRef[] = []
    for (const { card, pageId, imageUrl } of post.slides ?? []) {
        if (!card) continue
        const names = snapshotPageNames(card.snapshot)
        const current = saves.get(card.id) ?? {
            key: card.id, cardId: card.id, saveId: card.saveId ?? null, type: card.type,
            name: snapshotName(card.snapshot) || card.type,
            pages: [],
        }
        const id = pageId ?? ""
        if (current.pages.some(page => page.id === id)) continue
        const page = { id, name: names.get(id) ?? `Page ${current.pages.length + 1}`, previewUrl: imageUrl }
        saves.set(card.id, { ...current, pages: [...current.pages, page] })
        slides.push({ key: card.id, pageId: id })
    }
    return { saves: [...saves.values()], slides }
}

export function toCreateRequest(pick: SlidePick) {
    const saveIds = new Map(pick.saves.map(save => [save.key, save.saveId ?? ""]))
    return {
        cards: pick.saves.map(save => ({ saveId: save.saveId ?? "", type: save.type })),
        slides: pick.slides.map(slide => ({ saveId: saveIds.get(slide.key) ?? "", pageId: slide.pageId })),
    }
}

export function toUpdateRequest(pick: SlidePick): Pick<IUpdatePostBody, "cards" | "slides"> {
    const saves = new Map(pick.saves.map(save => [save.key, save]))
    return {
        cards: pick.saves.map((save): PostCardUpdate => (isKeptCard(save) ? { cardId: save.cardId! } : { saveId: save.saveId ?? "", type: save.type })),
        slides: pick.slides.flatMap((slide): PostSlideUpdate[] => {
            const save = saves.get(slide.key)
            if (!save) return []
            return isKeptCard(save) ? [{ cardId: save.cardId!, pageId: slide.pageId || null }] : [{ saveId: save.saveId ?? "", pageId: slide.pageId }]
        }),
    }
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface InitialSave {
    saveId: string
    type: PostSaveType
    pageId?: string
}

export function initialSaveFrom(params: { save?: string | string[], type?: string | string[], page?: string | string[] }): InitialSave | null {
    const { save, type, page } = params
    if (typeof save !== "string" || !GUID.test(save) || typeof type !== "string" || !isPostSaveType(type)) return null
    return typeof page === "string" && GUID.test(page) ? { saveId: save, type, pageId: page } : { saveId: save, type }
}
