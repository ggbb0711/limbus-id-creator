'use client'
import React, { ReactElement, ReactNode, createContext, useContext, useMemo } from "react";
import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect";
import { StatusEffectEntry, StatusEffectIndex, buildStatusEffectIndex, renderStatusEffects } from "features/cardCreator/utils/keywords/statusEffectIds";

export interface StatusEffectData {
    get: (id: string) => StatusEffectEntry | undefined
    idForKeyword: (keyword: string) => string | undefined
    render: (html: string) => string
}

function statusEffectDataOf(index: StatusEffectIndex): StatusEffectData {
    return {
        get: id => index.byId.get(id),
        idForKeyword: keyword => index.idByKeyword.get(keyword),
        render: html => renderStatusEffects(html, index),
    }
}

let baseOnly: StatusEffectData | null = null

const StatusEffectContext = createContext<StatusEffectData | null>(null)

export function useStatusEffectData(): StatusEffectData {
    const data = useContext(StatusEffectContext)
    if (data) return data
    baseOnly ??= statusEffectDataOf(buildStatusEffectIndex([]))
    return baseOnly
}

export function StatusEffectProvider({ customEffects, children }: { customEffects: readonly ICustomEffect[], children: ReactNode }): ReactElement {
    const data = useMemo(() => statusEffectDataOf(buildStatusEffectIndex(customEffects)), [customEffects])
    return <StatusEffectContext.Provider value={data}>{children}</StatusEffectContext.Provider>
}
