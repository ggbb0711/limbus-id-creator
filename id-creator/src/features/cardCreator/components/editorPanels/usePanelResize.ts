import React, { useCallback, useEffect, useRef, useState } from "react"
import { clampPanelWidth, parseSavedWidth } from "features/cardCreator/utils/layout/panelWidth"
import { readStorage, writeStorage } from "utils/storage"

export function usePanelResize(storageKey: string, side: "left" | "right", onClose: () => void, fallback?: number) {
    const [width, setWidth] = useState(() => parseSavedWidth(readStorage(storageKey), undefined, undefined, fallback))
    const isDragging = useRef(false)
    const panelRef = useRef<HTMLElement>(null)

    const startResize = useCallback((event: React.MouseEvent) => {
        event.preventDefault()
        isDragging.current = true
        document.body.style.cursor = "col-resize"
        document.body.style.userSelect = "none"
    }, [])

    useEffect(() => {
        const stop = () => {
            isDragging.current = false
            document.body.style.cursor = ""
            document.body.style.userSelect = ""
        }
        const move = (event: MouseEvent) => {
            if (!isDragging.current || !panelRef.current) return
            const rect = panelRef.current.getBoundingClientRect()
            const resize = clampPanelWidth(side === "left" ? event.clientX - rect.left : rect.right - event.clientX)
            if (resize.type === "close") {
                stop()
                onClose()
                return
            }
            setWidth(resize.width)
            writeStorage(storageKey, String(resize.width))
        }
        const up = () => { if (isDragging.current) stop() }
        window.addEventListener("mousemove", move)
        window.addEventListener("mouseup", up)
        return () => {
            window.removeEventListener("mousemove", move)
            window.removeEventListener("mouseup", up)
        }
    }, [onClose, side, storageKey])

    return { width, panelRef, startResize, style: { "--panel-width": `${width}px` } as React.CSSProperties }
}
