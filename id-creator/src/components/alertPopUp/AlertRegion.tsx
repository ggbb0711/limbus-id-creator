'use client'
import React, { ReactElement, ReactNode, createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";

interface AlertRegionState {
    slot: HTMLElement | null
    setSlot: (slot: HTMLElement | null) => void
}

const AlertRegionContext = createContext<AlertRegionState | null>(null)

export function AlertRegionProvider({ children }: { children: ReactNode }): ReactElement {
    const [slot, setSlot] = useState<HTMLElement | null>(null)
    return <AlertRegionContext.Provider value={{ slot, setSlot }}>{children}</AlertRegionContext.Provider>
}

export function useAlertRegionSlotRef(): (slot: HTMLElement | null) => void {
    return useContext(AlertRegionContext)?.setSlot ?? (() => {})
}

export function AlertRegionPortal({ children }: { children: ReactNode }): ReactElement | null {
    const slot = useContext(AlertRegionContext)?.slot
    return slot ? createPortal(children, slot) : null
}
