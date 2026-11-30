import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../lib/api/products'
import { getCart, saveCart } from '../../lib/cart'
import { customerLoginDestination } from '../../lib/navigation'
import Checkout from './Checkout'

const { getUser, getProfile, placeOrder } = vi.hoisted(() => ({
  getUser: vi.fn(),
  getProfile: vi.fn(),
  placeOrder: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => table === 'addresses'
          ? Promise.resolve({ data: [], error: null })
          : { single: getProfile },
      }),
    }),
    rpc: placeOrder,
    auth: { getUser },
  },
}))
const product: Product = {
  id: 1,
  name: 'Round gallon refill',
  description: null,
  price: 30,
  stock: 12,
  containerSize: '5 gal',
  available: true,
}

const savedAddress = '12 Session Road, Baguio City'

function addressBox() {
  return screen.getByLabelText('Delivery Address')
}

function renderCheckout() {
  return render(
    <MemoryRouter initialEntries={['/checkout']}>
      <Routes>
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/stations" element={<p>Stations page</p>} />
        <Route path="/orders/:orderId/track" element={<p>Tracking page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  saveCart([{ product, quantity: 2 }])
  getUser.mockReset()
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
  getProfile.mockReset()
  getProfile.mockResolvedValue({ data: { address: savedAddress }, error: null })
  placeOrder.mockReset()
  placeOrder.mockResolvedValue({
    data: { id: 123, order_reference: 'ORD-123' },
    error: null,
  })
})

describe('Checkout delivery address', () => {
  it('starts with the address saved on the profile', async () => {
    renderCheckout()
    expect(await screen.findByDisplayValue(savedAddress)).toBe(addressBox())
  })

  it("doesn't replace an address typed before the profile loads", async () => {
    let resolveProfile: (value: unknown) => void = () => {}
    getProfile.mockReturnValue(new Promise((resolve) => (resolveProfile = resolve)))

    renderCheckout()
    fireEvent.change(await screen.findByLabelText('Delivery Address'), { target: { value: 'Office, Magsaysay Ave' } })
    await vi.waitFor(() => expect(getProfile).toHaveBeenCalled())
    await act(async () => {
      resolveProfile({ data: { address: savedAddress }, error: null })
    })

    expect(addressBox()).toHaveValue('Office, Magsaysay Ave')
  })

  it('asks guests to log in before address entry and saves the checkout destination', async () => {
    getUser.mockResolvedValue({
      data: { user: null },
      error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' },
    })
    renderCheckout()
    expect(await screen.findByRole('link', { name: 'Log in to check out' }))
      .toHaveAttribute('href', '/login?next=%2Fcheckout')
    expect(screen.queryByLabelText('Delivery Address')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Place order/ })).not.toBeInTheDocument()
    expect(getCart()).toHaveLength(1)
    expect(getProfile).not.toHaveBeenCalled()
  })

  it('preserves delivery instructions when the address is corrected', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    const instructions = screen.getByLabelText('Delivery instructions (optional)')
    fireEvent.change(instructions, { target: { value: 'Please use the side entrance' } })
    fireEvent.change(addressBox(), { target: { value: '14 Session Road, Baguio City' } })
    expect(instructions).toHaveValue('Please use the side entrance')
  })

  it('offers keyboard access to map-center placement and saves the confirmed pin', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('button', { name: 'Set drop-off pin (optional)' }))
    expect(await screen.findByRole('region', { name: 'Choose your drop-off' }))
      .toHaveAttribute('tabindex', '0')
    const useCenter = screen.getByRole('button', { name: 'Use map center' })
    useCenter.focus()
    expect(useCenter).toHaveFocus()
    fireEvent.click(useCenter)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm pin' }))
    fireEvent.change(addressBox(), { target: { value: '14 Session Road, Baguio City' } })
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Confirm the pin for this address')
    expect(placeOrder).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Adjust drop-off pin' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm pin' }))
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Order placed' })).toBeInTheDocument()
    expect(placeOrder).toHaveBeenCalledWith('place_customer_order', expect.objectContaining({
      latitude: 14.6, longitude: 121,
    }))
  })

  it('allows checkout and tracking return paths and rejects external redirects', () => {
    expect(customerLoginDestination('?next=%2Fcheckout')).toBe('/checkout')
    expect(customerLoginDestination('?next=%2Forders%2F42%2Ftrack')).toBe('/orders/42/track')
    expect(customerLoginDestination('?next=%2F%2Fother.example')).toBe('/')
  })
  it('leaves the box empty when the profile can not be loaded', async () => {
    getProfile.mockRejectedValue(new Error('network down'))
    renderCheckout()
    await vi.waitFor(() => expect(getProfile).toHaveBeenCalled())
    expect(addressBox()).toHaveValue('')
  })
})

describe('Checkout confirmation', () => {
  it('shows the order reference on checkout and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    renderCheckout()

    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))

    expect(await screen.findByRole('heading', { name: 'Order placed' }))
      .toBeInTheDocument()
    // Focus moves to the heading in an effect after it renders.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Order placed' })).toHaveFocus(),
    )
    expect(screen.queryByLabelText('Delivery Address')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Order reference number' }))
      .toHaveValue('ORD-123')
    expect(screen.getByRole('textbox', { name: 'Order reference number' }))
      .toHaveAttribute('readonly')
    expect(screen.getByRole('link', { name: 'Track this order' }))
      .toHaveAttribute('href', '/orders/123/track')

    fireEvent.click(screen.getByRole('button', { name: 'Copy order reference' }))
    await screen.findByText('Reference number copied.')
    expect(writeText).toHaveBeenCalledWith('ORD-123')
    expect(screen.getByRole('button', { name: 'Copied' })).toBeDisabled()

    fireEvent.click(screen.getByRole('link', { name: 'Back to stations' }))
    expect(await screen.findByText('Stations page')).toBeInTheDocument()
  })

  it('briefly shows a check after copying, then restores the copy button', async () => {
    vi.useFakeTimers()

    try {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      })
      renderCheckout()

      await act(async () => {
        await Promise.resolve()
      })
      fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
        await Promise.resolve()
      })

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Copy order reference' }))
        await Promise.resolve()
      })
      expect(screen.getByRole('button', { name: 'Copied' })).toBeDisabled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1400)
      })
      expect(screen.getByRole('button', { name: 'Copy order reference' }))
        .toBeEnabled()

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Copy order reference' }))
        await Promise.resolve()
      })
      expect(writeText).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reuses the order request after a lost response and checkout reload', async () => {
    placeOrder.mockRejectedValueOnce(new Error('network down'))
    const checkout = renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Try placing it again')
    expect(getCart()).toHaveLength(1)
    checkout.unmount()

    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Order placed' })).toBeInTheDocument()
    expect(placeOrder).toHaveBeenCalledTimes(2)
    expect(placeOrder.mock.calls[0][1].request_id).toBe(placeOrder.mock.calls[1][1].request_id)
    expect(getCart()).toHaveLength(0)
  })
  it('keeps the order reference visible until the customer chooses to track it', async () => {
    vi.useFakeTimers()
    try {
      renderCheckout()
      await act(async () => {})
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
      })
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10000)
      })

      expect(screen.getByRole('textbox', { name: 'Order reference number' })).toHaveValue('ORD-123')
      fireEvent.click(screen.getByRole('link', { name: 'Track this order' }))
      expect(screen.getByText('Tracking page')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
