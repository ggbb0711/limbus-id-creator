"use client"
import React, { ReactElement, useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

const GPT_SRC = "https://securepubads.g.doubleclick.net/tag/js/gpt.js"
const AD_UNIT_PATH = "/23368375120/1044__limbus-company-id-creator.com__default__InFold"
const AD_DIV_ID = "div-gpt-ad-limbus-company-id-creatorcomInFold"
const AD_SIZE: [number, number] = [1, 1]

type GptSlot = {
    setConfig?: (config: { collapseDiv?: "DISABLED" | "BEFORE_FETCH" | "ON_NO_FILL" }) => void
    addService: (service: PubAdsService) => GptSlot
}

type PubAdsService = {
    refresh: (slots: GptSlot[]) => void
}

type GoogleTag = {
    cmd?: Array<() => void>
    defineSlot?: (adUnitPath: string, size: [number, number], divId: string) => GptSlot | null
    pubads?: () => PubAdsService
    setConfig?: (config: { disableInitialLoad?: boolean }) => void
    enableServices?: () => void
    display?: (divId: string) => void
    destroySlots?: (slots: GptSlot[]) => void
}

declare global {
    interface Window {
        googletag: GoogleTag
    }
}

export default function PurifyDigitalAd(): ReactElement {
    const pathname = usePathname()

    useEffect(() => {
        window.googletag = window.googletag || {}
        const queue = window.googletag.cmd = window.googletag.cmd || []
        let slot: GptSlot | null = null
        queue.push(() => {
            const tag = window.googletag
            slot = tag.defineSlot?.(AD_UNIT_PATH, AD_SIZE, AD_DIV_ID) ?? null
            if (!slot || !tag.pubads) return
            const pubads = tag.pubads()
            slot.addService(pubads)
            slot.setConfig?.({ collapseDiv: "ON_NO_FILL" })
            tag.setConfig?.({ disableInitialLoad: true })
            tag.enableServices?.()
            tag.display?.(AD_DIV_ID)
            pubads.refresh([slot])
        })
        return () => {
            window.googletag?.cmd?.push(() => {
                if (slot) window.googletag?.destroySlots?.([slot])
            })
        }
    }, [pathname])

    return <>
        <Script src={GPT_SRC} strategy="afterInteractive"/>
        <div id={AD_DIV_ID} style={{ position: "fixed", left: 0, bottom: 0, width: AD_SIZE[0], height: AD_SIZE[1] }}/>
    </>
}
