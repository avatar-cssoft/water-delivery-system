// After a deploy, a tab that is still running the old build asks for chunk files
// that no longer exist. Reloading fetches the new build.

const RELOAD_FLAG = 'wds-chunk-reload-at'
// Within this window a second failure is a real problem, not a stale tab: do not loop.
const RELOAD_WINDOW_MS = 30_000

const CHUNK_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk [\w-]+ failed/i

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  const text = error instanceof Error
    ? `${error.name} ${error.message}`
    : typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error)
  return CHUNK_ERROR_PATTERN.test(text)
}

/**
 * Reloads the page once for a stale chunk. Returns false, without reloading, when a
 * reload already happened a moment ago (or sessionStorage is unavailable and so a loop
 * could not be ruled out).
 */
export function reloadOnceForStaleChunk(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_FLAG))
    if (last && Date.now() - last < RELOAD_WINDOW_MS) return false
    sessionStorage.setItem(RELOAD_FLAG, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

/** Handles Vite's `vite:preloadError`, fired when a lazy chunk or its CSS fails to load. */
export function installStaleChunkRecovery(): () => void {
  const onPreloadError = (event: Event) => {
    if (reloadOnceForStaleChunk()) event.preventDefault()
  }
  window.addEventListener('vite:preloadError', onPreloadError)
  return () => window.removeEventListener('vite:preloadError', onPreloadError)
}
