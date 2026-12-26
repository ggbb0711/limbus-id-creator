import { buildPostFilterQuery, parsePostFilterParams, parseSort, toSearchParams } from './postFilterQuery'

describe('parseSort', () => {
    it.each([
        [null, 'Latest'],
        ['Title', 'Title'],
        ['MostViewed', 'MostViewed'],
        ['0', 'Latest'],
        ['toString', 'Latest'],
        ['nope', 'Latest'],
    ])('%p -> %s', (value, sort) => {
        expect(parseSort(value)).toBe(sort)
    })
})

describe('buildPostFilterQuery', () => {
    it('sets and clears the search text', () => {
        expect(buildPostFilterQuery('', { q: 'abc' })).toBe('q=abc')
        expect(buildPostFilterQuery('q=abc', { q: '' })).toBe('')
    })

    it('replaces tags with repeated parameters', () => {
        expect(buildPostFilterQuery('tag=old&q=x', { tag: ['a', 'b'] })).toBe('q=x&tag=a&tag=b')
    })

    it('drops the default sort from the url', () => {
        expect(buildPostFilterQuery('', { sort: 'Title' })).toBe('sort=Title')
        expect(buildPostFilterQuery('sort=Title', { sort: 'Latest' })).toBe('')
    })

    it('resets the page unless one is given', () => {
        expect(buildPostFilterQuery('page=3&q=x', { q: 'y' })).toBe('q=y')
        expect(buildPostFilterQuery('', { page: 2 })).toBe('page=2')
        expect(buildPostFilterQuery('page=3&q=x', { page: 5 })).toBe('page=5&q=x')
        expect(buildPostFilterQuery('q=x', { page: 0 })).toBe('q=x')
    })

    it('encodes special characters', () => {
        expect(buildPostFilterQuery('', { q: 'a&b #c' })).toBe('q=a%26b+%23c')
    })
})

describe('parsePostFilterParams', () => {
    it('drops prototype keys and unknown tags', () => {
        const params = new URLSearchParams('tag=constructor&tag=toString&tag=__proto__&tag=Faust&tag=nope')
        expect(parsePostFilterParams(params).tagKeys).toEqual(['Faust'])
    })

    it('removes duplicate tags', () => {
        expect(parsePostFilterParams(new URLSearchParams('tag=Faust&tag=Faust&tag=Burn')).tagKeys).toEqual(['Faust', 'Burn'])
    })

    it('reads search, sort and page with safe defaults', () => {
        expect(parsePostFilterParams(new URLSearchParams('q=hi&sort=bogus&page=1.5'))).toEqual({ q: 'hi', tagKeys: [], sort: 'Latest', page: 0 })
        expect(parsePostFilterParams(new URLSearchParams('sort=Title&page=2'))).toMatchObject({ sort: 'Title', page: 2 })
    })
})

describe('toSearchParams', () => {
    it('turns a Next searchParams record into URLSearchParams', () => {
        const params = toSearchParams({ q: 'a b', tag: ['Faust', 'Burn'], page: undefined })
        expect(params.get('q')).toBe('a b')
        expect(params.getAll('tag')).toEqual(['Faust', 'Burn'])
        expect(params.has('page')).toBe(false)
    })
})
