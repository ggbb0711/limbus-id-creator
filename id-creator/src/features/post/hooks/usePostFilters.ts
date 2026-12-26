'use client'
import { useCallback, useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { appConfig } from "config/env.client"
import { useDebouncedValue } from "hooks/useDebouncedValue"
import { TagList } from "features/post/utils/TagList"
import { PostFilterUpdate, buildPostFilterQuery, parsePostFilterParams } from "features/post/utils/postFilterQuery"

type HistoryMode = "push" | "replace"

export function usePostFilters() {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const { q: urlSearch, tagKeys, sort: sortedBy, page: currPage } = parsePostFilterParams(searchParams)
    const tags = tagKeys.map(key => TagList[key])
    const [search, setSearch] = useState(urlSearch)
    const [syncedSearch, setSyncedSearch] = useState(urlSearch)

    if (syncedSearch !== urlSearch) {
        setSyncedSearch(urlSearch)
        setSearch(urlSearch)
    }

    const updateQuery = useCallback((next: PostFilterUpdate, mode: HistoryMode = "push") => {
        const query = buildPostFilterQuery(window.location.search, next)
        const url = query ? `${pathname}?${query}` : pathname
        if (mode === "push") window.history.pushState(null, "", url)
        else window.history.replaceState(null, "", url)
    }, [pathname])

    const debouncedSearch = useDebouncedValue(search, appConfig.timing.searchDebounceMs)

    useEffect(() => {
        if (debouncedSearch !== search || debouncedSearch === urlSearch) return
        updateQuery({ q: debouncedSearch }, "replace")
    }, [debouncedSearch, search, urlSearch, updateQuery])

    return {
        search,
        setSearch,
        tagKeys,
        tags,
        sortedBy,
        currPage,
        updateQuery,
        filter: { title: urlSearch, tag: tags.map(tag => tag.tagName), sortedBy },
    }
}

export type PostFiltersState = ReturnType<typeof usePostFilters>
