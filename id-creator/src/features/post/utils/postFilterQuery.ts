import { PostSortOption, isPostSortOption } from "features/post/types/PostSortOptions"
import { TagKey, isTagKey } from "features/post/utils/TagList"

import { parsePage, withPage } from "utils/parsePage"

export interface PostFilterUpdate {
    q?: string
    tag?: string[]
    sort?: PostSortOption
    page?: number
}

export interface PostFilterParams {
    q: string
    tagKeys: TagKey[]
    sort: PostSortOption
    page: number
}

type ParamSource = { get(name: string): string | null, getAll(name: string): string[] }

export const parseSort = (value: string | null): PostSortOption => (isPostSortOption(value) ? value : "Latest")

export function parsePostFilterParams(params: ParamSource): PostFilterParams {
    return {
        q: params.get("q") ?? "",
        tagKeys: [...new Set(params.getAll("tag").filter(isTagKey))],
        sort: parseSort(params.get("sort")),
        page: parsePage(params.get("page")),
    }
}

export function toSearchParams(record: Record<string, string | string[] | undefined>): URLSearchParams {
    const params = new URLSearchParams()
    Object.entries(record).forEach(([key, value]) => {
        if (Array.isArray(value)) value.forEach(v => params.append(key, v))
        else if (value !== undefined) params.set(key, value)
    })
    return params
}

export function buildPostFilterQuery(current: URLSearchParams | string, next: PostFilterUpdate): string {
    const params = new URLSearchParams(current)
    if (next.q !== undefined) {
        if (next.q) params.set("q", next.q)
        else params.delete("q")
    }
    if (next.tag !== undefined) {
        params.delete("tag")
        next.tag.forEach(key => params.append("tag", key))
    }
    if (next.sort !== undefined) {
        if (next.sort === "Latest") params.delete("sort")
        else params.set("sort", next.sort)
    }
    return withPage(params.toString(), next.page ?? 0)
}
