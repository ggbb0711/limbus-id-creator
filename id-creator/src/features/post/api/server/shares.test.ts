import { notFound, permanentRedirect } from 'next/navigation'
import { apiGetOrUnavailable } from 'api/server/serverFetch'
import { loadSharedSaveForRoute } from './shares'

jest.mock('server-only', () => ({}))
jest.mock('next/navigation', () => ({
    notFound: jest.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
    permanentRedirect: jest.fn((path: string) => { throw new Error(`REDIRECT ${path}`) }),
}))
jest.mock('api/server/serverFetch', () => ({
    apiGetOrUnavailable: jest.fn(),
    isUnavailable: (value: unknown) => typeof value === 'object' && value !== null && 'unavailable' in value,
}))

const shared = { code: 'k3x9p2wq0z', slug: 'lcd-ishmael', name: 'LCD Ishmael' }

describe('loadSharedSaveForRoute', () => {
    beforeEach(() => {
        jest.mocked(apiGetOrUnavailable).mockReset()
        jest.mocked(notFound).mockClear()
        jest.mocked(permanentRedirect).mockClear()
    })

    it('asks for the save by the code in the key, without caching', async () => {
        jest.mocked(apiGetOrUnavailable).mockResolvedValue(shared)

        await expect(loadSharedSaveForRoute('lcd-ishmael-k3x9p2wq0z')).resolves.toBe(shared)
        expect(apiGetOrUnavailable).toHaveBeenCalledWith('/Save/Shared/k3x9p2wq0z', { revalidate: 0 })
    })

    it.each(['old-name-k3x9p2wq0z', 'k3x9p2wq0z'])('redirects %s to the url with the current save name', async key => {
        jest.mocked(apiGetOrUnavailable).mockResolvedValue(shared)

        await expect(loadSharedSaveForRoute(key)).rejects.toThrow('REDIRECT /share/lcd-ishmael-k3x9p2wq0z')
    })

    it('gives not found for a turned off link or a key with no code', async () => {
        jest.mocked(apiGetOrUnavailable).mockResolvedValue(null)

        await expect(loadSharedSaveForRoute('lcd-ishmael-k3x9p2wq0z')).rejects.toThrow('NEXT_NOT_FOUND')
        await expect(loadSharedSaveForRoute('nonsense')).rejects.toThrow('NEXT_NOT_FOUND')
    })

    it('passes a removed link through for the unavailable page', async () => {
        jest.mocked(apiGetOrUnavailable).mockResolvedValue({ unavailable: true, code: 'SHARE_REMOVED' })

        await expect(loadSharedSaveForRoute('lcd-ishmael-k3x9p2wq0z')).resolves.toEqual({ unavailable: true, code: 'SHARE_REMOVED' })
    })
})
