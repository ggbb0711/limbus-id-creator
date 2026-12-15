import { reportError, toError } from './reportError'

describe('toError', () => {
    it('keeps Error instances', () => {
        const error = new TypeError('bad')
        expect(toError(error)).toBe(error)
    })

    it('wraps strings', () => {
        expect(toError('oops').message).toBe('oops')
    })

    it('serialises objects', () => {
        expect(toError({ code: 5 }).message).toBe('{"code":5}')
    })

    it('names RTK Query error objects by status', () => {
        expect(toError({ status: 500, data: {} }).message).toBe('API error 500')
        expect(toError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' }).message).toBe('API error FETCH_ERROR: TypeError: Failed to fetch')
    })

    it('falls back to String for unserialisable values', () => {
        const circular: Record<string, unknown> = {}
        circular.self = circular
        expect(toError(circular).message).toBe('[object Object]')
    })
})

describe('reportError', () => {
    it('logs the error with its context in production', () => {
        jest.replaceProperty(process.env, 'NODE_ENV', 'production')
        const log = jest.spyOn(console, 'error').mockImplementation(() => {})
        reportError('boom', { context: 'test', extra: { id: 1 } })
        expect(log).toHaveBeenCalledWith('[test]', expect.objectContaining({ message: 'boom' }), { id: 1 })
    })
})
