import uuid from "react-uuid"
import { CardLayout, SplashArtMode } from "features/cardCreator/constants"
import type { ISplashArtTranslation } from "./ICardInfoBase"

export interface PageSkill {
    skillId: string
    hidden: boolean
    shortened: boolean
}

export interface ICardPage {
    id: string
    name: string
    layout: CardLayout
    width: number
    height: number
    splashArtMode: SplashArtMode
    splashArtScale: number
    splashArtTranslation: ISplashArtTranslation
    hideStats: boolean
    hideSinCost: boolean
    hideSinResistance: boolean
    isPreview: boolean
    skills: PageSkill[]
}

export type PageSetting = Exclude<keyof ICardPage, "id" | "name" | "skills">

export const createPage = (skillIds: readonly string[], overrides: Partial<ICardPage> = {}): ICardPage => ({
    id: uuid(),
    name: "Page 1",
    layout: "Horizontal",
    width: 1440,
    height: 1000,
    splashArtMode: "Beside",
    splashArtScale: 1,
    splashArtTranslation: { x: 0, y: 0 },
    hideStats: false,
    hideSinCost: false,
    hideSinResistance: false,
    isPreview: false,
    skills: skillIds.map(skillId => ({ skillId, hidden: false, shortened: false })),
    ...overrides,
})
