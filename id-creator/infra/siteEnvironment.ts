type Environment = Record<string, string | undefined>

const REQUIRED_KEYS = ['API_URL', 'NEXT_PUBLIC_SERVER_URL', 'NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'NEXT_PUBLIC_ASSET_URL']
const SERVER_KEYS = [
    'API_URL', 'API_REVALIDATE_SECONDS', 'LIST_REVALIDATE_SECONDS', 'API_TIMEOUT_MS', 'HOME_LATEST_POSTS', 'SITEMAP_POST_COUNT',
]
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/

export function siteEnvironment(env: Environment): Record<string, string> {
    const site: Record<string, string> = {}
    for (const [key, value] of Object.entries(env)) {
        if (value?.trim() && (key.startsWith('NEXT_PUBLIC_') || SERVER_KEYS.includes(key))) site[key] = value.trim()
    }

    const missing = REQUIRED_KEYS.filter(key => !site[key])
    if (missing.length > 0) throw new Error(`Missing environment variables for the deploy: ${missing.join(', ')}`)

    const local = Object.keys(site).filter(key => LOCAL_URL.test(site[key]))
    if (local.length > 0) throw new Error(`These variables point at a local server: ${local.join(', ')}`)

    return site
}
