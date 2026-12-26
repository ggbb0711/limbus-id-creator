import 'server-only'
import { notFound, permanentRedirect } from 'next/navigation'
import { Unavailable, isUnavailable } from 'api/server/serverFetch'
import { getPost } from 'features/post/api/server/posts'
import { IPost } from 'features/post/types/IPost'
import { postKeyOf, postPath } from 'utils/postUrl'

export async function loadPostForRoute(key: string): Promise<IPost | Unavailable> {
    const post = await getPost(key)
    if (!post) notFound()
    if (isUnavailable(post)) return post
    if (key !== postKeyOf(post)) permanentRedirect(postPath(post))
    return post
}
