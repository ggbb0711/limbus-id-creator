import React from "react";
import type { Metadata } from "next";
import { getSharedSave, loadSharedSaveForRoute } from "features/post/api/server/shares";
import SharePage from "features/post/sharePage/SharePage";
import { isUnavailable } from "api/server/serverFetch";
import UnavailablePage from "components/unavailablePage/UnavailablePage";
import { getUnavailableContent } from "components/unavailablePage/unavailableContent";
import { sharePath } from "utils/postUrl";
import { baseOpenGraph } from "config/siteMetadata";

const NOT_INDEXED = { index: false, follow: false }

export async function generateMetadata({ params }: PageProps<"/share/[shareKey]">): Promise<Metadata> {
    const { shareKey } = await params
    const shared = await getSharedSave(shareKey)
    if (!shared) return { title: "Card not found", robots: NOT_INDEXED }
    if (isUnavailable(shared)) return { title: getUnavailableContent(shared.code).title, robots: NOT_INDEXED }
    const description = `A custom Limbus Company ${shared.type === "Identity" ? "Identity" : "E.G.O"} by ${shared.userName}`
    return {
        title: shared.name,
        description,
        robots: NOT_INDEXED,
        alternates: { canonical: sharePath({ shareCode: shared.code, shareSlug: shared.slug }) },
        openGraph: { ...baseOpenGraph, title: shared.name, description, type: "article" },
        twitter: { card: "summary_large_image", title: shared.name, description },
    }
}

export default async function Page({ params }: PageProps<"/share/[shareKey]">) {
    const { shareKey } = await params
    const shared = await loadSharedSaveForRoute(shareKey)
    if (isUnavailable(shared)) return <UnavailablePage code={shared.code}/>
    return <SharePage shared={shared}/>
}
