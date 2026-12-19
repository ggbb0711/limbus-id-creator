"use client"
import React, { ReactElement, useEffect, useRef } from "react";
import MonumetricAd from "./MonumetricAd";
import { MonumetricUnit } from "./monumetricUnits";

const FOOTER_AD_HEIGHT = "--footer-ad-height"

export default function FooterAd(): ReactElement {
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!ref.current) return
        const root = document.documentElement
        const observer = new ResizeObserver(([entry]) => root.style.setProperty(FOOTER_AD_HEIGHT, `${entry.contentRect.height}px`))
        observer.observe(ref.current)
        return () => {
            observer.disconnect()
            root.style.removeProperty(FOOTER_AD_HEIGHT)
        }
    }, [])

    return <div ref={ref} className="footer-ad">
        <MonumetricAd unit={MonumetricUnit.FooterInScreen}/>
    </div>
}
