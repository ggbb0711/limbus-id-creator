import React, { ReactElement } from "react";
import Link from "next/link";
import Image from "next/image";
import "./PaginatedPost.css"
import { IPostDisplayCard } from "features/post/types/IPostDisplayCard";
import { absolutePostUrl, postPath } from "utils/postUrl";
import { getTag } from "features/post/utils/TagList";
import TagChip from "features/post/components/tagChip/TagChip";
import PostStats from "features/post/components/postStats/PostStats";
import ShareMenu from "features/post/components/shareMenu/ShareMenu";
import Spinner from "components/ui/spinner/Spinner";
import formatDisplayDate from "utils/formatDisplayDate";

const MAX_CARD_TAGS = 3

export function PostDisplayCard(post: IPostDisplayCard) {
    const { title, cardImg, userIcon, userName, userId, created, tags, viewCount, commentCount } = post
    const href = postPath(post)
    return <div className="post-display-card">
        <Link prefetch={false} href={href} tabIndex={-1} aria-hidden="true">
            <div className="post-display-card-img-container">
                <Image className="post-display-card-img" src={cardImg} alt={`${title}: Limbus Company custom card by ${userName}`} width={1440} height={1000} sizes="(max-width: 940px) 100vw, 580px" quality={90} />
            </div>
        </Link>
        <div className="post-display-card-footer">
            <p className="post-display-meta-txt">Posted: {formatDisplayDate(created)}</p>
            <div className="post-display-tag-container">
                {tags.slice(0, MAX_CARD_TAGS).map(t => <TagChip key={t} tag={getTag(t)} className="post-display-card-tag" iconClassName="post-display-card-tag-img" iconSize={12}/>)}
                {tags.length > MAX_CARD_TAGS && <p className="post-display-meta-txt">({tags.length - MAX_CARD_TAGS} more)</p>}
            </div>
            <div className="center-element">
                <Link prefetch={false} href={"/user/" + userId} tabIndex={-1} aria-hidden="true">
                    <Image className="post-display-card-footer-author-icon" src={userIcon} alt="" width={40} height={40} />
                </Link>
                <div className="post-display-card-footer-description">
                    <Link prefetch={false} href={href} className="post-display-card-title">
                        <p>{title}</p>
                    </Link>
                    <Link prefetch={false} href={"/user/" + userId}>
                        <p className="post-display-card-footer-author-name">{userName}</p>
                    </Link>
                </div>
            </div>
            <div className="post-display-tag-container r">
                <PostStats viewCount={viewCount} commentCount={commentCount} itemClassName="post-display-card-tag" iconSize={12}/>
                <ShareMenu url={absolutePostUrl(post)} title={title} triggerClassName="post-display-card-tag" iconSize={12}/>
            </div>
        </div>
    </div>
}

export function PostDisplayCardLoading(): ReactElement {
    return <div className="post-display-card-loading">
        <Spinner/>
    </div>
}

export function PostListSkeleton({ count }: { count: number }): ReactElement {
    return <>{Array.from({ length: count }, (_, i) => <PostDisplayCardLoading key={i}/>)}</>
}
