import React from "react";
import SiteShell from "components/layout/SiteShell";

export default function ShareLayout({ children }: LayoutProps<"/share">) {
    return <SiteShell footer={false}>{children}</SiteShell>
}
