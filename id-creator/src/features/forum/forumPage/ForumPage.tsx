'use client'
import { ReactElement } from "react";
import Link from "next/link";
import { InitialPostPage, PaginatedPost, PostFilters, usePaginatedPosts, usePostFilters } from "features/post";
import "./ForumPage.css"
import { useAuth } from "hooks/useAuth";
import LoginPromptButton from "components/loginMenu/LoginPromptButton";

export default function ForumPage({ initialPosts }: { initialPosts?: InitialPostPage }): ReactElement {
    const filters = usePostFilters()
    const { currPage, updateQuery } = filters
    const { user, isInitializing } = useAuth()
    const { postList, maxCount, pageSize, isLoading, error, refetch } = usePaginatedPosts(currPage, filters.filter, initialPosts)

    return <div className="page-container">
        <div className="page-content">
            <PostFilters filters={filters}/>
            <div className="forum-new-post-container">
                {isInitializing ? null : user ?
                    <Link href="/new-post" className="main-button">Create new Post</Link> :
                    <LoginPromptButton>Login to post</LoginPromptButton>
                }
            </div>
            <PaginatedPost currPage={currPage}
                maxCount={maxCount}
                pageLimit={pageSize}
                postList={postList}
                fetchPost={(page) => updateQuery({ page })}
                isLoading={isLoading}
                error={error}
                onRetry={refetch}/>
        </div>
    </div>
}
