import AdsenseScript from "components/ads/AdsenseScript";
import MonumetricAd from "components/ads/MonumetricAd";
import { MonumetricUnit } from "components/ads/monumetricUnits";
import React from "react";
import type { Metadata } from "next";
import HomePage from "features/home/homePage/HomePage";
import { getLatestPosts } from "features/post/api/server/posts";
import { serverConfig } from "config/env.server";

export const metadata: Metadata = {
    alternates: { canonical: "/" },
}

export const revalidate = 600

export default async function Page() {
    const result = await getLatestPosts(serverConfig.homeLatestPosts)
    return <>
        <AdsenseScript/>
        <MonumetricAd unit={MonumetricUnit.PillarLeft} className="pillar-ad"/>
        <HomePage latestPosts={result.ok ? result.data.list : null} />
    </>
}
