import uuid from "react-uuid"
import { ISkillBase } from "../../ISkillBase"
import { MENTAL_EFFECT_DEFAULT_NAME } from "features/cardCreator/constants"

export interface IMentalEffect extends ISkillBase<"MentalEffect"> {
    name: string
    effect: string
}

export const createMentalEffect = (overrides: Partial<Omit<IMentalEffect, "type">> = {}): IMentalEffect => ({
    inputId: uuid(),
    name: MENTAL_EFFECT_DEFAULT_NAME,
    effect: "",
    ...overrides,
    type: "MentalEffect",
})
