import type { FetchBaseQueryArgs } from '@reduxjs/toolkit/query'

const API_HOST = 'https://api.limbus-company-id-creator.com'

const mockFetchBaseQuery = jest.fn<unknown, [FetchBaseQueryArgs]>()

jest.mock('@reduxjs/toolkit/query/react', () => {
    const actual = jest.requireActual('@reduxjs/toolkit/query/react')
    return { ...actual, fetchBaseQuery: (options: FetchBaseQueryArgs) => mockFetchBaseQuery(options) }
})

describe('BaseApi server url', () => {
    const originalEnv = { ...process.env }

    afterEach(() => {
        process.env = { ...originalEnv }
        jest.resetModules()
    })

    it('sends requests straight to the api subdomain with credentials', async () => {
        process.env.NEXT_PUBLIC_SERVER_URL = API_HOST
        jest.resetModules()

        await import('./BaseApi')

        expect(mockFetchBaseQuery).toHaveBeenCalledWith(expect.objectContaining({ baseUrl: `${API_HOST}/API`, credentials: 'include' }))
    })
})
