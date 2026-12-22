import { CardLayout, SplashArtMode } from "features/cardCreator/constants"
import { ICardInfoBase, ISplashArtTranslation } from "features/cardCreator/types/ICardInfoBase"
import { ICardPage, PageSkill } from "features/cardCreator/types/ICardPage"
import { SkillDetail } from "features/cardCreator/types/SkillDetail"
import { SkillType } from "features/cardCreator/types/SkillTypes"
import { hashCard } from "features/cardCreator/utils/save/hashCard"

export interface PageLayout {
    cardLayout: CardLayout
    cardWidth: number
    cardHeight: number
    splashArtMode: SplashArtMode
    splashArtScale: number
    splashArtTranslation: ISplashArtTranslation
    hideStats: boolean
    hideSinCost: boolean
    hideSinResistance: boolean
}

export type CardView<T extends ICardInfoBase> = T & PageLayout & {
    page: ICardPage
    pageSkills: SkillDetail[]
}

const PREVIEW_SKILL_TYPES: ReadonlySet<SkillType> = new Set(["OffenseSkill", "DefenseSkill", "PassiveSkill"])

export const findPage = (card: ICardInfoBase, pageId: string | null | undefined): ICardPage =>
    card.pages.find(page => page.id === pageId) ?? card.pages[0]

export function viewPage<T extends ICardInfoBase>(card: T, page: ICardPage = card.pages[0]): CardView<T> {
    const byId = new Map(card.skillDetails.map(skill => [skill.inputId, skill]))
    const pageSkills = page.skills
        .filter(skill => !skill.hidden)
        .flatMap(skill => byId.get(skill.skillId) ?? [])
        .filter(skill => !page.isPreview || PREVIEW_SKILL_TYPES.has(skill.type))
    return {
        ...card,
        page,
        pageSkills,
        cardLayout: page.layout,
        cardWidth: page.width,
        cardHeight: page.height,
        splashArtMode: page.splashArtMode,
        splashArtScale: page.splashArtScale,
        splashArtTranslation: page.splashArtTranslation,
        hideStats: page.hideStats,
        hideSinCost: page.hideSinCost,
        hideSinResistance: page.hideSinResistance,
    }
}

export function nextPageName(pages: readonly ICardPage[]): string {
    const used = new Set(pages.map(page => page.name))
    let number = pages.length + 1
    while (used.has(`Page ${number}`)) number++
    return `Page ${number}`
}

export const copyPage = (page: ICardPage, id: string, name: string): ICardPage => ({
    ...page,
    id,
    name,
    splashArtTranslation: { ...page.splashArtTranslation },
    skills: page.skills.map(skill => ({ ...skill, hidden: false })),
})

export function syncPageSkills(skills: readonly PageSkill[], skillIds: readonly string[]): PageSkill[] {
    const known = new Set(skillIds)
    const seen = new Set<string>()
    const kept = skills.filter(skill => known.has(skill.skillId) && !seen.has(skill.skillId) && seen.add(skill.skillId))
    const missing = skillIds.filter(id => !seen.has(id)).map(skillId => ({ skillId, hidden: true, shortened: false }))
    return [...kept, ...missing]
}

export const pagesUsingSkill = (pages: readonly ICardPage[], skillId: string): ICardPage[] =>
    pages.filter(page => page.skills.some(skill => skill.skillId === skillId && !skill.hidden))

export const pagePreviewHash = (card: ICardInfoBase, page: ICardPage): string =>
    hashCard({ ...viewPage(card, page), pages: undefined, imageIds: undefined })
