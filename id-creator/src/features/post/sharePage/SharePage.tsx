import React, { ReactElement } from "react";
import { CardViewer } from "features/cardCreator";
import AuthorBadge from "features/post/components/authorBadge/AuthorBadge";
import { ISharedSave } from "features/post/types/ISharedSave";
import formatDisplayDate from "utils/formatDisplayDate";
import "./SharePage.css";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

export function sharedPageImages(shared: ISharedSave): string[] {
    const pages = isRecord(shared.saveInfo) && Array.isArray(shared.saveInfo.pages) ? shared.saveInfo.pages : []
    return pages.flatMap(page => (isRecord(page) && typeof page.previewImg === "string" && page.previewImg ? [page.previewImg] : []))
}

export default function SharePage({ shared }: { shared: ISharedSave }): ReactElement {
    return <div className="shared-card-page">
        <div className="shared-card-bar">
            <h1>{shared.name}</h1>
            <AuthorBadge userId={shared.userId} userName={shared.userName} userIcon={shared.userIcon} size={26} iconClassName="post-author-icon"/>
            <span>Saved {formatDisplayDate(shared.saveTime)}</span>
            <span className="shared-card-tag">Read-only</span>
        </div>
        <CardViewer type={shared.type === "Identity" ? "id" : "ego"} saveInfo={shared.saveInfo}/>
    </div>
}
