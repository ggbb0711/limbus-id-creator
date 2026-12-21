import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect"
import { toKeywordKey } from "features/cardCreator/utils/keywords/keywords"
import { stripHtml } from "utils/htmlUtils"

export interface StatusEffectInfo {
    key: string
    name: string
    image: string
    color: string
    description: string
}

export const fromCustomEffect = (effect: ICustomEffect): StatusEffectInfo => ({
    key: toKeywordKey(effect.name),
    name: effect.name,
    image: effect.customImg,
    color: effect.effectColor,
    description: effect.effect,
})

export const hasDescription = (info: StatusEffectInfo): boolean => stripHtml(info.description).trim().length > 0
