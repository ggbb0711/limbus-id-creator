import { CardHtmlAttribute } from "config/cardHtml"

export type CoinEffect =
    | { type: "normal" }
    | { type: "unbreakable" }
    | { type: "excision" }
    | {
        type: "custom",
        name: string,
        color: string,
        imageSrc: string,
    }

function hasCoinEffect(skillEffect: string, value: string): boolean {
    return skillEffect.includes(`${CardHtmlAttribute.CustomCoinEffect}="${value}"`)
        || skillEffect.includes(`${CardHtmlAttribute.CustomCoinEffect}='${value}'`)
}

function getCustomCoinEffect(skillEffect: string, coinNo: number): CoinEffect | null {
    if (typeof DOMParser === "undefined") return null

    const parser = new DOMParser()
    const doc = parser.parseFromString(skillEffect, "text/html")
    const customCoinElement = doc.querySelector(`[${CardHtmlAttribute.CustomCoinEffect}^="coin-effect-${coinNo}-custom-"]`)

    if (!customCoinElement) return null

    const image = customCoinElement.querySelector("img.status-icon")
    return {
        type: "custom",
        name: customCoinElement.textContent ?? "",
        color: (customCoinElement as HTMLElement).style.color,
        imageSrc: image?.getAttribute("src") ?? "",
    }
}

export type CustomCoinLookup = (coinNo: number) => CoinEffect | null

export function getCoinEffect(skillEffect: string, coinNo: number, customCoinAt?: CustomCoinLookup): CoinEffect {
    if (hasCoinEffect(skillEffect, `coin-effect-${coinNo}-unbreakable`)) return { type: "unbreakable" }
    if (hasCoinEffect(skillEffect, `coin-effect-${coinNo}-excision`)) return { type: "excision" }

    return customCoinAt?.(coinNo) ?? getCustomCoinEffect(skillEffect, coinNo) ?? { type: "normal" }
}

export const MAX_DRAWN_COINS = 10

export function getCoinEffects(skillEffect: string, coinNo: number, customCoinAt?: CustomCoinLookup, max = MAX_DRAWN_COINS): CoinEffect[] {
    if (coinNo > max) return [{ type: "normal" }]
    return Array.from({ length: Math.max(0, coinNo) }, (_, i) => getCoinEffect(skillEffect, i + 1, customCoinAt))
}
