import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OfflineBanner from './OfflineBanner'

function setOnline(value: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(value)
  act(() => { window.dispatchEvent(new Event(value ? 'online' : 'offline')) })
}

afterEach(() => vi.restoreAllMocks())

describe('OfflineBanner', () => {
  it('shows nothing while online', () => {
    render(<OfflineBanner />)
    expect(screen.queryByText(/You’re offline/)).not.toBeInTheDocument()
  })

  it('appears when the connection drops, in a polite live region, and goes when it returns', () => {
    render(<OfflineBanner />)
    setOnline(false)
    expect(screen.getByText(/You’re offline/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is saved')
    setOnline(true)
    expect(screen.queryByText(/You’re offline/)).not.toBeInTheDocument()
  })
})
