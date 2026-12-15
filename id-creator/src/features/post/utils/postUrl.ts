import { siteUrl } from "config/siteMetadata"

export const postPath = (postId: string) => `/post/${encodeURIComponent(postId)}`

export const absolutePostUrl = (postId: string) => `${siteUrl}${postPath(postId)}`
