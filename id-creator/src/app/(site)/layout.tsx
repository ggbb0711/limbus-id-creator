import React from "react";
import MonumetricAd from "components/ads/MonumetricAd";
import { MonumetricUnit } from "components/ads/monumetricUnits";
import SiteShell from "components/layout/SiteShell";

export default function SiteLayout({ children }: LayoutProps<"/">) {
    return <SiteShell>
        <MonumetricAd unit={MonumetricUnit.HeaderInScreen} className="header-ad"/>
        {children}
    </SiteShell>
}
