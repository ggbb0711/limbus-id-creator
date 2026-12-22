import { SkillDetail } from "./SkillDetail"
import { ICardPage, createPage } from "./ICardPage"

export interface ISplashArtTranslation {
    x: number
    y: number
}

export interface ICardInfoBase {
    title: string
    name: string
    splashArt: string
    sinnerColor: string
    sinnerIcon: string
    skillDetails: SkillDetail[]
    pages: ICardPage[]
    localSaveId: 1
    schemaVersion?: number
    imageIds?: Record<string, string>
}

export const createCardInfoBaseDefaults = (): Omit<ICardInfoBase, "skillDetails" | "pages"> => ({
    title: "",
    name: "",
    splashArt: "",
    sinnerColor: "var(--Yi-Sang-color)",
    sinnerIcon: "/Images/sinner-icon/Yi_Sang_Icon.webp",
    localSaveId: 1,
})

export const withPages = <T extends ICardInfoBase>(info: Omit<T, "pages">, pages?: ICardPage[]): T =>
    ({ ...info, pages: pages ?? [createPage(info.skillDetails.map(skill => skill.inputId))] }) as T
