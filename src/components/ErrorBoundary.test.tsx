import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from './ErrorBoundary'
import {
  installStaleChunkRecovery,
  isChunkLoadError,
  reloadOnceForStaleChunk,
} from '../lib/staleChunk'

function Boom({ message }: { message: string }): never {
  throw new Error(message)
}

const reload = vi.fn()

beforeEach(() => {
  sessionStorage.clear()
  reload.mockReset()
  vi.stubGlobal('location', { ...window.location, reload })
  // React logs caught render errors; keep the test output readable.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(<ErrorBoundary><p>All good</p></ErrorBoundary>)
    expect(screen.getByText('All good')).toBeInTheDocument()
  })

  it('shows a fallback with Reload and Go home when a child throws', () => {
    render(<ErrorBoundary><Boom message="render failed" /></ErrorBoundary>)

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/')
    // An ordinary error does not trigger the stale-chunk reload.
    expect(reload).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('clears the fallback when resetKey changes', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a"><Boom message="render failed" /></ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(<ErrorBoundary resetKey="/b"><p>Recovered</p></ErrorBoundary>)
    expect(screen.getByText('Recovered')).toBeInTheDocument()
  })

  it('reloads once for a stale-chunk error, then only shows the fallback', () => {
    const chunkError = 'Failed to fetch dynamically imported module: /assets/Orders-abc.js'
    const { unmount } = render(<ErrorBoundary><Boom message={chunkError} /></ErrorBoundary>)

    expect(screen.getByRole('heading', { name: 'A new version is available' })).toBeInTheDocument()
    expect(reload).toHaveBeenCalledTimes(1)
    unmount()

    // The page came back with the same failure: no reload loop.
    render(<ErrorBoundary><Boom message={chunkError} /></ErrorBoundary>)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })
})

describe('stale chunk recovery', () => {
  it.each([
    'Failed to fetch dynamically imported module: /a.js',
    'Importing a module script failed.',
    'Loading chunk 12 failed.',
  ])('recognises "%s"', (message) => {
    expect(isChunkLoadError(new Error(message))).toBe(true)
  })

  it('recognises ChunkLoadError by name and ignores ordinary errors', () => {
    const error = new Error('boom')
    error.name = 'ChunkLoadError'
    expect(isChunkLoadError(error)).toBe(true)
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  it('reloads only once per session window', () => {
    expect(reloadOnceForStaleChunk()).toBe(true)
    expect(reloadOnceForStaleChunk()).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads on vite:preloadError once, and lets a repeat error through', () => {
    const remove = installStaleChunkRecovery()

    const first = new Event('vite:preloadError', { cancelable: true })
    window.dispatchEvent(first)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(first.defaultPrevented).toBe(true)

    const second = new Event('vite:preloadError', { cancelable: true })
    window.dispatchEvent(second)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)

    remove()
  })
})
