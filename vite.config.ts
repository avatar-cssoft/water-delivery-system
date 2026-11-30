import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

/** The origin (scheme and host) of a URL, with a `{s}` subdomain turned into a wildcard. */
function originOf(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url.replace('{s}', 'SUBDOMAIN'))
    return parsed.origin.replace('SUBDOMAIN', '*')
  } catch {
    return null
  }
}

/**
 * The app is hosted as static files (GitHub Pages), which can't send response headers, so
 * the Content-Security-Policy ships as a <meta> tag in production builds. It allows scripts
 * from this site only, and network calls only to Supabase and the map tile server.
 * (frame-ancestors can't be set from a meta tag; it needs a real header on another host.)
 */
function contentSecurityPolicy(env: Record<string, string>): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      const supabase = originOf(env.VITE_SUPABASE_URL)
      const supabaseSources = supabase
        ? [supabase, supabase.replace(/^https:/, 'wss:')]
        : ['https://*.supabase.co', 'wss://*.supabase.co']
      const tiles = originOf(env.VITE_MAP_TILE_URL || DEFAULT_TILE_URL) ?? 'https://tile.openstreetmap.org'
      const policy = [
        "default-src 'self'",
        "script-src 'self'",
        // React and Leaflet set inline style attributes; scripts stay locked down.
        "style-src 'self' 'unsafe-inline'",
        `img-src 'self' data: blob: ${tiles} ${supabaseSources[0]}`,
        "font-src 'self' data:",
        `connect-src 'self' ${supabaseSources.join(' ')}`,
        "object-src 'none'",
        "frame-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
      return [{
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      }]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // The Pages workflow sets BASE_PATH=/water-delivery-system/; local dev stays at /.
    base: process.env.BASE_PATH ?? '/',
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env)],
  }
})
