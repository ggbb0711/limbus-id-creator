import { siteUrl } from "config/siteMetadata"

export interface PostLink {
    slug: string
    code: string
}

export interface ShareLink {
    shareSlug?: string | null
    shareCode: string
}

export type PostKey = { code: string } | { id: string }

const KEY_PATTERN = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*-)?([a-z0-9]{10})$/
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const postKeyOf = ({ slug, code }: PostLink) => slug ? `${slug}-${code}` : code

export const postPath = (post: PostLink) => `/post/${encodeURIComponent(postKeyOf(post))}`

export const postEditPath = (post: PostLink) => `/post/${encodeURIComponent(postKeyOf(post))}/edit`

export const absolutePostUrl = (post: PostLink) => `${siteUrl}${postPath(post)}`

export const shareKeyOf = ({ shareSlug, shareCode }: ShareLink) => postKeyOf({ slug: shareSlug ?? "", code: shareCode })

export const sharePath = (share: ShareLink) => `/share/${encodeURIComponent(shareKeyOf(share))}`

export const absoluteShareUrl = (share: ShareLink) => `${siteUrl}${sharePath(share)}`

export function codeOfKey(key: string): string | null {
    return key.match(KEY_PATTERN)?.[1] ?? null
}

export function resolvePostKey(key: string): PostKey | null {
    if (GUID_PATTERN.test(key)) return { id: key }
    const code = codeOfKey(key)
    return code ? { code } : null
}

export function postApiPath(key: string): string | null {
    const resolved = resolvePostKey(key)
    if (!resolved) return null
    return "id" in resolved ? `/Post/${encodeURIComponent(resolved.id)}` : `/Post/Code/${resolved.code}`
}
