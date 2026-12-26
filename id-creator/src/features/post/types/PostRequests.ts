import { PostSortOption } from "./PostSortOptions"

export interface GetPostsFilter {
    title?: string
    tag?: string[]
    sortedBy?: PostSortOption
    userId?: string
    excludeIds?: string[]
}

export interface GetPostsParams extends GetPostsFilter {
    page: number
    limit: number
}

export type PostCardUpdate = { cardId: string } | { saveId: string, type: "Identity" | "Ego" }

export type PostSlideUpdate = { cardId: string, pageId: string | null } | { saveId: string, pageId: string }

export interface IUpdatePostBody {
    description: string
    cards: PostCardUpdate[]
    slides: PostSlideUpdate[]
    tags: string[]
}

export interface ICreatePostBody {
    title: string
    description: string
    cards: { saveId: string, type: "Identity" | "Ego" }[]
    slides?: { saveId: string, pageId: string }[]
    tags: string[]
}
