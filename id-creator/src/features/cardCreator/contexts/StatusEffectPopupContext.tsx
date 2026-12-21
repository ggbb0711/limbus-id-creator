'use client'
import React, { ReactElement, ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ICustomEffect } from "features/cardCreator/types/skills/customEffect/ICustomEffect";
import { StatusEffectInfo, hasDescription } from "features/cardCreator/types/StatusEffectInfo";
import { baseStatusEffect, baseStatusEffectInfoOf } from "features/cardCreator/utils/keywords/BaseStatusEffect";
import { toKeywordKey } from "features/cardCreator/utils/keywords/keywords";
import { keywordKeyFinder, selectionClipboard } from "features/cardCreator/utils/keywords/statusEffectClipboard";
import { CardHtmlAttribute } from "config/cardHtml";
import { StatusEffectIdType, isStatusEffectId, parseStatusEffectId } from "features/cardCreator/utils/keywords/statusEffectIds";
import { StatusEffectData, StatusEffectProvider, useStatusEffectData } from "./StatusEffectContext";
import StatusEffectPopup from "features/cardCreator/components/statusEffectPopup/StatusEffectPopup";

export interface StatusEffectPopupState {
    current: StatusEffectInfo | null
    anchor: Element | null
    isOpen: boolean
    open: (info: StatusEffectInfo, anchor: Element) => void
    close: () => void
    openFromElement: (target: EventTarget | null) => boolean
}

const statusEffectPopupState: StatusEffectPopupState = {
    current: null,
    anchor: null,
    isOpen: false,
    open: () => {},
    close: () => {},
    openFromElement: () => false,
}

let findBaseKey: ((el: Element) => string | null) | null = null

const describedInfo = (info: StatusEffectInfo | undefined): StatusEffectInfo | undefined =>
    info && hasDescription(info) ? info : undefined

function popupInfoForChip(anchor: Element, statusEffects: StatusEffectData): StatusEffectInfo | undefined {
    const id = anchor.getAttribute(CardHtmlAttribute.StatusEffect)
    if (isStatusEffectId(id)) return describedInfo(statusEffects.get(id)?.info)
    const byName = statusEffects.idForKeyword(toKeywordKey(anchor.textContent?.trim() ?? ""))
    if (byName && parseStatusEffectId(byName)?.type === StatusEffectIdType.Custom) return describedInfo(statusEffects.get(byName)?.info)
    findBaseKey ??= keywordKeyFinder(baseStatusEffect)
    const key = findBaseKey(anchor)
    return describedInfo(key ? baseStatusEffectInfoOf(key) : undefined)
}

const StatusEffectPopupContext = createContext<StatusEffectPopupState>(statusEffectPopupState)

export function useStatusEffectPopup(): StatusEffectPopupState {
    return useContext(StatusEffectPopupContext)
}

interface StatusEffectPopupProviderProps {
    customEffects: readonly ICustomEffect[]
    children: ReactNode
}

export function StatusEffectPopupProvider({ customEffects, children }: StatusEffectPopupProviderProps): ReactElement {
    return <StatusEffectProvider customEffects={customEffects}>
        <StatusEffectPopupStateProvider>{children}</StatusEffectPopupStateProvider>
    </StatusEffectProvider>
}

function StatusEffectPopupStateProvider({ children }: { children: ReactNode }): ReactElement {
    const statusEffects = useStatusEffectData()
    const [popup, setPopup] = useState<{ current: StatusEffectInfo, anchor: Element } | null>(null)

    const open = useCallback((current: StatusEffectInfo, anchor: Element) => setPopup({ current, anchor }), [])
    const close = useCallback(() => setPopup(null), [])

    const openFromElement = useCallback((target: EventTarget | null) => {
        if (!(target instanceof Element)) return false
        const anchor = target.closest(`[${CardHtmlAttribute.StatusEffect}]`)
        if (!anchor) return false
        const info = popupInfoForChip(anchor, statusEffects)
        if (!info) return false
        setPopup({ current: info, anchor })
        return true
    }, [statusEffects])

    useEffect(() => {
        const copyStatusEffects = (event: ClipboardEvent) => {
            if (event.defaultPrevented || !event.clipboardData) return
            const clipboard = selectionClipboard(window.getSelection())
            if (!clipboard) return
            event.clipboardData.setData("text/plain", clipboard.text)
            event.clipboardData.setData("text/html", clipboard.html)
            event.preventDefault()
        }
        document.addEventListener("copy", copyStatusEffects)
        return () => document.removeEventListener("copy", copyStatusEffects)
    }, [])

    const value = useMemo<StatusEffectPopupState>(() => ({
        current: popup?.current ?? null,
        anchor: popup?.anchor ?? null,
        isOpen: popup !== null,
        open,
        close,
        openFromElement,
    }), [popup, open, close, openFromElement])

    return <StatusEffectPopupContext.Provider value={value}>
        {children}
        <StatusEffectPopup/>
    </StatusEffectPopupContext.Provider>
}
