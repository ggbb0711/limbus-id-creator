import { clientEnv } from "config/env.client"
import { STATIC_IMAGE_PREFIX } from "config/imageUpload"

const assetHost = clientEnv.assetUrl.replace(/\/+$/, "")
const assetPrefix = `${assetHost}${STATIC_IMAGE_PREFIX}`
const staticSrcAttribute = new RegExp(`(\\ssrc=["'])${STATIC_IMAGE_PREFIX}`, "g")

export function staticImageUrl(src: string): string
export function staticImageUrl(src: string | undefined): string | undefined
export function staticImageUrl(src: string | undefined): string | undefined {
    return assetHost && src?.startsWith(STATIC_IMAGE_PREFIX) ? `${assetHost}${src}` : src
}

export const storedStaticImagePath = (src: string): string =>
    assetHost && src.startsWith(assetPrefix) ? src.slice(assetHost.length) : src

export const staticImageHtml = (html: string): string =>
    assetHost ? html.replace(staticSrcAttribute, `$1${assetPrefix}`) : html
