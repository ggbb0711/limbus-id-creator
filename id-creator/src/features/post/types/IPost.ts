import { TagKey } from "features/post/utils/TagList"
import { PostAuthor } from "./PostAuthor"

export type PostCardType = "Identity" | "Ego"

export interface IPostCardSnapshot {
    id: string
    type: PostCardType
    saveId?: string | null
    snapshot: unknown
}

export interface IPostSlide {
    pageId?: string | null
    imageUrl: string
    card?: IPostCardSnapshot | null
}

export interface IPost extends PostAuthor {
    id: string
    code: string
    slug: string
    title: string
    imagesAttach: string[]
    description: string
    tags: TagKey[]
    viewCount: number
    commentCount: number
    created: string
    updated?: string | null
    slides?: IPostSlide[]
    hasCards?: boolean
}
