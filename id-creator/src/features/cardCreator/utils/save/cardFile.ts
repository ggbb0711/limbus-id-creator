import { z } from "zod"
import { CARD_FILE_EXTENSION, CARD_FILE_FORMAT } from "features/cardCreator/constants"
import type { CardType } from "features/cardCreator/editors/CardEditorDefinition"
import { CardInfo } from "features/cardCreator/types/CardInfo"
import { CURRENT_SCHEMA_VERSION } from "features/cardCreator/utils/save/migrateCardInfo"

export enum CardFileError {
    InvalidJson = "InvalidJson",
    NotACardFile = "NotACardFile",
    WrongCardType = "WrongCardType",
}

export type CardFileResult = { ok: true, card: Record<string, unknown> } | { ok: false, error: CardFileError }

const CARD_TYPES = ["id", "ego"] as const satisfies readonly CardType[]

const cardFileSchema = z.object({
    format: z.literal(CARD_FILE_FORMAT),
    cardType: z.enum(CARD_TYPES),
    card: z.record(z.string(), z.unknown()),
})

export function serializeCardFile(info: CardInfo, cardType: CardType): string {
    const card = { ...info }
    delete card.imageIds
    return JSON.stringify({ format: CARD_FILE_FORMAT, cardType, schemaVersion: CURRENT_SCHEMA_VERSION, card })
}

export function parseCardFile(text: string, cardType: CardType): CardFileResult {
    let raw: unknown
    try {
        raw = JSON.parse(text)
    } catch {
        return { ok: false, error: CardFileError.InvalidJson }
    }
    const parsed = cardFileSchema.safeParse(raw)
    if (!parsed.success) return { ok: false, error: CardFileError.NotACardFile }
    if (parsed.data.cardType !== cardType) return { ok: false, error: CardFileError.WrongCardType }
    return { ok: true, card: parsed.data.card }
}

export function cardFileName(name: string | undefined, cardType: CardType): string {
    const safeName = (name ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim()
    return `${safeName || "card"}.${cardType}${CARD_FILE_EXTENSION}`
}
