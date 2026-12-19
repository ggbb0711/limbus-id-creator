import React from "react";
import type { Metadata, Viewport } from "next";
import "styles/reset.css";
import "styles/style.css";
import "components/notFoundPage/NotFoundPage.css";
import "components/errorBoundary/ErrorBoundary.css";
import { mikodacs, rubik } from "styles/fonts";
import { THEME_COLOR, siteMetadata } from "config/siteMetadata";
import { GoogleAnalytics } from '@next/third-parties/google'
import Providers from "./providers";
import { clientEnv } from "config/env.client";
import PurifyDigitalAd from "components/ads/PurifyDigitalAd";

export const metadata: Metadata = siteMetadata

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
}

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
      <html lang="en" className={`${rubik.variable} ${mikodacs.variable}`}>
        <head>
          {/* Google site verification */}
          {clientEnv.googleSiteVerification && <meta name="google-site-verification" content={clientEnv.googleSiteVerification} />}
          <script async type="text/javascript" src="//monu.delivery/site/0/f/fd18d4-be8d-4fee-b977-3be2cc7a59b9.js" data-cfasync="false"></script>
        </head>
        <body>
          <Providers>{children}</Providers>
          <PurifyDigitalAd/>
        </body>
        {clientEnv.gaId && <GoogleAnalytics gaId={clientEnv.gaId}/>}
      </html>
    )
}
