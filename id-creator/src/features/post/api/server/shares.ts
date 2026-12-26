import 'server-only'
import { cache } from 'react'
import { notFound, permanentRedirect } from 'next/navigation'
import { Unavailable, apiGetOrUnavailable, isUnavailable } from 'api/server/serverFetch'
import { ISharedSave } from 'features/post/types/ISharedSave'
import { codeOfKey, shareKeyOf, sharePath } from 'utils/postUrl'

export const getSharedSave = cache(async (shareKey: string) => {
    const code = codeOfKey(shareKey)
    return code ? apiGetOrUnavailable<ISharedSave>(`/Save/Shared/${code}`, { revalidate: 0 }) : null
})

export async function loadSharedSaveForRoute(shareKey: string): Promise<ISharedSave | Unavailable> {
    const shared = await getSharedSave(shareKey)
    if (!shared) notFound()
    if (isUnavailable(shared)) return shared
    const link = { shareCode: shared.code, shareSlug: shared.slug }
    if (shareKey !== shareKeyOf(link)) permanentRedirect(sharePath(link))
    return shared
}
