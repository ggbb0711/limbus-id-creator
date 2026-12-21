import { siteEnvironment } from './siteEnvironment'

const valid = {
    API_URL: 'https://api.example.com',
    NEXT_PUBLIC_SERVER_URL: 'https://api.example.com',
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: 'client-id',
    NEXT_PUBLIC_ASSET_URL: 'https://assets.example.com',
}

describe('siteEnvironment', () => {
    it('keeps site variables and leaves out everything else', () => {
        expect(siteEnvironment({
            ...valid, NEXT_PUBLIC_MAX_SKILLS: '40', API_TIMEOUT_MS: '5000', HOME_LATEST_POSTS: '', AWS_SECRET_ACCESS_KEY: 'secret',
        })).toEqual({ ...valid, NEXT_PUBLIC_MAX_SKILLS: '40', API_TIMEOUT_MS: '5000' })
    })

    it.each(Object.keys(valid))('fails when %s is missing', key => {
        expect(() => siteEnvironment({ ...valid, [key]: ' ' })).toThrow(key)
    })

    it.each(['http://localhost:8080', 'http://127.0.0.1:8080'])('fails when a url points at %s', url => {
        expect(() => siteEnvironment({ ...valid, NEXT_PUBLIC_SERVER_URL: url })).toThrow('NEXT_PUBLIC_SERVER_URL')
    })
})
