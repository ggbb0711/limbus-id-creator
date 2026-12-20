"use client"
import React, { ReactElement, useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { reportError } from "utils/reportError";
import { MONUMETRIC_UNIT_MEDIA, MonumetricUnit } from "./monumetricUnits";
import "./MonumetricAd.css";

const NAVIGATED_EVENT = "monumetric:navigated"

type MonumetricTag = {
    cmd?: { push: (command: () => void) => unknown }
    display?: { slots: string[][] }
    spa?: { setCallback: (callback: () => void) => void }
}

declare global {
    interface Window {
        $MMT?: MonumetricTag
    }
}

function announceNavigation() {
    setTimeout(() => window.dispatchEvent(new Event(NAVIGATED_EVENT)))
}

let watchedSpa: MonumetricTag["spa"]

function watchNavigation({ spa }: MonumetricTag) {
    if (!spa || spa === watchedSpa) return
    watchedSpa = spa
    const pushState = window.history.pushState
    spa.setCallback(announceNavigation)
    const adPushState = window.history.pushState
    if (adPushState === pushState) return
    window.history.pushState = function (...args) {
        try {
            adPushState.apply(window.history, args)
        } catch {
            pushState.apply(window.history, args)
        }
    }
}

function requestAd(unit: MonumetricUnit) {
    const tag = window.$MMT = window.$MMT || {}
    const commands: Array<() => void> = []
    tag.cmd = tag.cmd || commands
    try {
        tag.cmd.push(() => {
            if (!window.$MMT) return
            watchNavigation(window.$MMT)
            window.$MMT.display?.slots.push([unit])
        })
    } catch (error) {
        reportError(error, { context: "monumetric", extra: { unit } })
    }
}

function keepRemovedSlotsParented(records: MutationRecord[]) {
    records.flatMap(record => [...record.removedNodes])
        .filter(node => !node.parentNode)
        .forEach(node => document.createElement("div").append(node))
}

interface MonumetricAdProps {
    unit: MonumetricUnit
    className?: string
}

export default function MonumetricAd({ unit, className = "" }: MonumetricAdProps): ReactElement | null {
    const containerRef = useRef<HTMLDivElement>(null)
    const media = MONUMETRIC_UNIT_MEDIA[unit]
    const subscribe = useCallback((onChange: () => void) => {
        if (!media) return () => {}
        const query = window.matchMedia(media)
        query.addEventListener("change", onChange)
        return () => query.removeEventListener("change", onChange)
    }, [media])
    const fitsViewport = useSyncExternalStore(subscribe, () => !media || window.matchMedia(media).matches, () => !media)

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        function fill() {
            const slotId = `mmt-${unit}`
            let slot = container!.querySelector(`[id="${slotId}"]`)
            if (slot?.classList.contains("mmt-primary")) return
            if (!slot) {
                slot = document.createElement("div")
                slot.id = slotId
                container!.append(slot)
            }
            requestAd(unit)
        }

        const observer = new MutationObserver(keepRemovedSlotsParented)
        observer.observe(container, { childList: true })
        window.addEventListener(NAVIGATED_EVENT, fill)
        fill()
        return () => {
            observer.disconnect()
            window.removeEventListener(NAVIGATED_EVENT, fill)
        }
    }, [unit, fitsViewport])

    if (!fitsViewport) return null
    return <div ref={containerRef} className={`monumetric-ad ${className}`}/>
}
