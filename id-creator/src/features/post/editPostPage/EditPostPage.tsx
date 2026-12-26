'use client'
import React, { ReactElement, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "hooks/useAuth";
import { useGetPostQuery } from "features/post/api/PostApi";
import getApiErrorMessage from "api/getApiErrorMessage";
import Spinner from "components/ui/spinner/Spinner";
import NewPostPage from "features/post/newPostPage/NewPostPage";
import { postPath } from "utils/postUrl";

export default function EditPostPage({ postKey }: { postKey: string }): ReactElement {
    const router = useRouter()
    const { user, isInitializing } = useAuth()
    const { data: post, error, isLoading } = useGetPostQuery(postKey, { refetchOnMountOrArgChange: true })
    const isAuthor = !!user && !!post && user.id === post.userId
    const isForbidden = !isInitializing && !!post && !isAuthor

    useEffect(() => {
        if (isForbidden && post) router.replace(postPath(post))
    }, [isForbidden, post, router])

    if (error) return <div className="page-container post-page">
        <div className="page-content" role="alert">{getApiErrorMessage(error)}</div>
    </div>

    if (isLoading || isInitializing || !post || !isAuthor) return <div className="page-container post-page">
        <div className="page-content center-element-vertically"><Spinner/></div>
    </div>

    return <NewPostPage post={post}/>
}
