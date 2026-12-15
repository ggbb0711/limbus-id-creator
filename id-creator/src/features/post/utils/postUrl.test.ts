import { siteUrl } from 'config/siteMetadata'
import { absolutePostUrl } from './postUrl'

describe('absolutePostUrl', () => {
    it('builds the encoded absolute post url from the site url', () => {
        expect(absolutePostUrl('a b/c')).toBe(`${siteUrl}/post/a%20b%2Fc`)
    })
})
