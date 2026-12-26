import React, { ReactElement } from "react";

export default function PanelIcon({ side }: { side: "left" | "right" }): ReactElement {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2"/>
        <path d={side === "left" ? "M9 4v16" : "M15 4v16"}/>
    </svg>
}
