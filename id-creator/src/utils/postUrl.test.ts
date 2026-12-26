import { siteUrl } from 'config/siteMetadata'
import { absolutePostUrl, absoluteShareUrl, codeOfKey, postApiPath, postEditPath, postKeyOf, postPath, resolvePostKey, sharePath } from './postUrl'

const post = { slug: 'lcd-osir-team-ishmael', code: 'k3x9p2wq0z' }

describe('postPath', () => {
    it.each([
        [post, '/post/lcd-osir-team-ishmael-k3x9p2wq0z'],
        [{ ...post, slug: '' }, '/post/k3x9p2wq0z'],
    ])('builds the path from the slug and code', (input, path) => {
        expect(postPath(input)).toBe(path)
    })

    it('builds the edit path and the absolute url', () => {
        expect(postEditPath(post)).toBe('/post/lcd-osir-team-ishmael-k3x9p2wq0z/edit')
        expect(absolutePostUrl(post)).toBe(`${siteUrl}/post/lcd-osir-team-ishmael-k3x9p2wq0z`)
    })
})

describe('sharePath', () => {
    it.each([
        [{ shareSlug: 'lcd-ishmael', shareCode: 'k3x9p2wq0z' }, '/share/lcd-ishmael-k3x9p2wq0z'],
        [{ shareSlug: '', shareCode: 'k3x9p2wq0z' }, '/share/k3x9p2wq0z'],
        [{ shareSlug: null, shareCode: 'k3x9p2wq0z' }, '/share/k3x9p2wq0z'],
    ])('builds the share path from the save slug and share code', (input, path) => {
        expect(sharePath(input)).toBe(path)
    })

    it('builds the absolute share url', () => {
        expect(absoluteShareUrl({ shareSlug: 'a', shareCode: 'k3x9p2wq0z' })).toBe(`${siteUrl}/share/a-k3x9p2wq0z`)
    })

    it('reads the code from a share key', () => {
        expect(codeOfKey('old-name-k3x9p2wq0z')).toBe('k3x9p2wq0z')
        expect(codeOfKey('nonsense')).toBeNull()
    })
})

describe('resolvePostKey', () => {
    it.each([
        ['lcd-osir-team-ishmael-k3x9p2wq0z', { code: 'k3x9p2wq0z' }],
        ['wrong-slug-k3x9p2wq0z', { code: 'k3x9p2wq0z' }],
        ['k3x9p2wq0z', { code: 'k3x9p2wq0z' }],
        ['3F2504E0-4F89-11D3-9A0C-0305E82C3301', { id: '3F2504E0-4F89-11D3-9A0C-0305E82C3301' }],
    ])('finds the code or the old guid in %s', (key, expected) => {
        expect(resolvePostKey(key)).toEqual(expected)
    })

    it.each(['', 'k3x9p2wq0', 'slugk3x9p2wq0z', 'slug-K3X9P2WQ0Z', 'slug-k3x9p2wq0z-'])('finds nothing in %p', (key) => {
        expect(resolvePostKey(key)).toBeNull()
    })
})

describe('postKeyOf and postApiPath', () => {
    it('matches only the canonical key', () => {
        expect(postKeyOf(post)).toBe('lcd-osir-team-ishmael-k3x9p2wq0z')
    })

    it.each([
        ['slug-k3x9p2wq0z', '/Post/Code/k3x9p2wq0z'],
        ['3f2504e0-4f89-11d3-9a0c-0305e82c3301', '/Post/3f2504e0-4f89-11d3-9a0c-0305e82c3301'],
        ['nonsense', null],
    ])('points %s at the right api path', (key, path) => {
        expect(postApiPath(key)).toBe(path)
    })
})
