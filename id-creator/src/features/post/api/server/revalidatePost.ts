'use server'
import { revalidatePath } from "next/cache"
import { PostLink, postPath } from "utils/postUrl"

export async function revalidatePost(post: PostLink, userId?: string): Promise<void> {
    revalidatePath(postPath(post))
    if (userId) revalidatePath(`/user/${encodeURIComponent(userId)}`)
    revalidatePath("/forum")
    revalidatePath("/")
}
