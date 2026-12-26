import nextConfig from '../../next.config'

describe('next.config images', () => {
    it('serves every image directly from its source instead of through an image optimizer', () => {
        expect(nextConfig.images?.unoptimized).toBe(true)
    })
})
