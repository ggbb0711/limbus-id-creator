'use client'
import { ReactElement } from "react"
import { appConfig } from "config/env.client"
import { canAddTag } from "utils/canAddTag"
import DropDown, { DropDownOption } from "components/ui/dropDown/DropDown"
import TagInput from "features/post/components/tagInput/TagInput"
import TagsContainer from "features/post/components/tagsContainer/TagsContainer"
import { tagKeyOf } from "features/post/utils/TagList"
import { PostSortOption } from "features/post/types/PostSortOptions"
import { PostFiltersState } from "features/post/hooks/usePostFilters"
import "./PostFilters.css"

const SORT_LABELS: Record<PostSortOption, string> = {
    Latest: "Latest",
    Earliest: "Earliest",
    MostViewed: "Most Viewed",
    MostCommented: "Most Commented",
    Title: "Title",
}

const SORT_OPTIONS: DropDownOption<PostSortOption>[] = (Object.keys(SORT_LABELS) as PostSortOption[]).map(value => ({ value, el: <div>{SORT_LABELS[value]}</div> }))

export default function PostFilters({ filters }: { filters: PostFiltersState }): ReactElement {
    const { search, setSearch, tagKeys, tags, sortedBy, updateQuery } = filters
    const maxTags = appConfig.limits.post.maxForumFilterTags
    return <>
        <div className="post-filter-input-container">
            <label htmlFor="searchPostName">Post name:</label>
            <input type="text" name="searchPostName" id="searchPostName" className="input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}/>
        </div>
        <div className="post-filter-input-container">
            <label htmlFor="tag">Tags:</label>
            <TagInput completeFn={(tag) => {
                const key = tagKeyOf(tag)
                if (key && canAddTag(tagKeys, key, maxTags)) updateQuery({ tag: [...tagKeys, key] })
            }} maxTag={maxTags} selectedCount={tagKeys.length} customClass={"input"} id={"tag"} ></TagInput>
        </div>
        <TagsContainer tags={tags} deleteTag={(i) => updateQuery({ tag: tagKeys.filter((_, index) => index !== i) })}/>
        <div className="center-element">
            <p>Sorted by: </p>
            <div className="post-filter-sorted-by">
                <DropDown<PostSortOption> options={SORT_OPTIONS} value={sortedBy} onChange={(s) => updateQuery({ sort: s })} label="Sort posts by"/>
            </div>
        </div>
    </>
}
