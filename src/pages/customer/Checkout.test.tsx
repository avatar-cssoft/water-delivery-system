import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../lib/api/products'
import { getCart, saveCart } from '../../lib/cart'
import { customerLoginDestination } from '../../lib/navigation'
import Checkout from './Checkout'

const { getUser, getProfile, placeOrder, addressRows } = vi.hoisted(() => ({
  addressRows: { current: [] as unknown[] },
  getUser: vi.fn(),
  getProfile: vi.fn(),
  placeOrder: vi.fn(),
}))

// Opening hours depend on the clock; these tests are about the form, so the station is open.
vi.mock('../../lib/stations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/stations')>()),
  openStatus: () => ({ open: true, label: 'Open until 7:00 PM' }),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => table === 'addresses'
          ? Promise.resolve({ data: addressRows.current, error: null })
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
  return screen.getByLabelText('Delivery address')
}

function chooseBarangay(value = 'Irisan') {
  fireEvent.change(screen.getByLabelText('Barangay'), { target: { value } })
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
  addressRows.current = []
  sessionStorage.clear()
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
    fireEvent.change(await screen.findByLabelText('Delivery address'), { target: { value: 'Office, Magsaysay Ave' } })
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
    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()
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
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Confirm the pin for this address')
    expect(placeOrder).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Adjust drop-off pin' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm pin' }))
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Order placed' })).toBeInTheDocument()
    expect(placeOrder).toHaveBeenCalledWith('place_customer_order', expect.objectContaining({
      latitude: 16.4023, longitude: 120.596,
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
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard)
    } else {
      delete (navigator as { clipboard?: unknown }).clipboard
    }
  })

  it('shows the order reference on checkout and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    renderCheckout()

    await screen.findByDisplayValue(savedAddress)
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))

    expect(await screen.findByRole('heading', { name: 'Order placed' }))
      .toBeInTheDocument()
    // Focus moves to the heading in an effect after it renders.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Order placed' })).toHaveFocus(),
    )
    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()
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
      chooseBarangay()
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
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Try placing it again')
    expect(getCart()).toHaveLength(1)
    checkout.unmount()

    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    chooseBarangay()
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
        chooseBarangay()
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

describe('Checkout fees, coverage and payment', () => {
  it('shows the subtotal, the delivery fee with its reason and a total that matches the button', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.change(screen.getByLabelText('Floors up from the ground'), { target: { value: '3' } })
    const summary = screen.getByRole('heading', { name: /Order summary/ }).closest('section')!
    // 2 gallons at 30 = 60; base fee 20; 3 floors with 1 free = 2 x 10.
    expect(within(summary).getByText('Subtotal').nextSibling).toHaveTextContent('₱60.00')
    expect(within(summary).getByText('Base delivery fee').nextSibling).toHaveTextContent('₱20.00')
    expect(within(summary).getByText(/2 floors up without a lift/).nextSibling).toHaveTextContent('₱20.00')
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent('₱100.00')
    expect(screen.getByRole('button', { name: 'Place order · ₱100.00' })).toBeInTheDocument()
  })

  it('warns before ordering when the barangay is outside the delivery zone, and sends nothing', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    chooseBarangay('Itogon')
    expect(screen.getByRole('alert')).toHaveTextContent(/isn’t one yet/)
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByText(/doesn’t deliver to Itogon yet/)).toBeInTheDocument()
    expect(screen.getByLabelText('Barangay')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Barangay')).toHaveFocus()
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it('accepts alternate spellings of a barangay', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    chooseBarangay('Brgy. Aurora Hill Proper')
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    expect(await screen.findByRole('heading', { name: 'Order placed' })).toBeInTheDocument()
  })

  it('explains what happens next for each payment method and sends the chosen one', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    const next = () => document.querySelector('.payment-next')!
    expect(next()).toHaveTextContent(/Prepare exact change/)
    fireEvent.click(screen.getByRole('radio', { name: /GCash/ }))
    expect(next()).toHaveTextContent(/then enter the reference number/)
    expect(next()).toHaveTextContent(/Awaiting payment/)
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('heading', { name: 'Order placed' })
    expect(placeOrder).toHaveBeenCalledWith('place_customer_order', expect.objectContaining({
      payment_choice: 'gcash', delivery_barangay: 'Irisan', delivery_floors: 0, expected_total: 80,
    }))
  })

  it('asks for the reference number after a GCash order', async () => {
    placeOrder.mockResolvedValue({
      data: { id: 123, order_reference: 'ORD-123', total: 80, payment_method: 'gcash', payment_status: 'awaiting_payment' },
      error: null,
    })
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('radio', { name: /GCash/ }))
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('heading', { name: 'Order placed' })
    expect(screen.getByLabelText('Payment reference number')).toBeInTheDocument()
    expect(screen.getByLabelText(/Screenshot of your receipt/)).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp')
  })

  it.each([
    [{ message: 'CHECKOUT_STOCK', details: '1', hint: 'Round gallon refill' }, /Round gallon refill is out of stock/],
    [{ message: 'CHECKOUT_MINIMUM', details: '2' }, /minimum order is 2 gallons/],
    [{ message: 'CHECKOUT_HOURS', details: '07:00' }, /Orders open at 7:00 AM/],
    [{ message: 'CHECKOUT_ZONE' }, /doesn’t deliver to that barangay/],
    [{ message: 'CHECKOUT_QUANTITY', details: '1', hint: 'Round gallon refill' }, /at most 50 of Round gallon refill/],
    [{ message: 'CHECKOUT_PRICE' }, /Prices or fees changed/],
  ])('explains the server answer %j in plain words', async (serverError, expected) => {
    placeOrder.mockResolvedValue({ data: null, error: serverError })
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findAllByRole('alert')
    expect(screen.getAllByRole('alert').map(alert => alert.textContent).join(' ')).toMatch(expected)
  })

  it('disables ordering while offline and says why', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      act(() => { window.dispatchEvent(new Event('offline')) })
      const button = screen.getByRole('button', { name: /Offline/ })
      expect(button).toBeDisabled()
    } finally {
      online.mockRestore()
      act(() => { window.dispatchEvent(new Event('online')) })
    }
  })

  it('keeps the request id in sessionStorage so a reload reuses it', async () => {
    placeOrder.mockRejectedValueOnce(new Error('network down'))
    const first = renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('alert')
    const stored = JSON.parse(sessionStorage.getItem('water_delivery_checkout_u1') ?? 'null')
    expect(stored.id).toBe(placeOrder.mock.calls[0][1].request_id)
    first.unmount()
  })
})

describe('Checkout saved address and remembered payment', () => {
  const home = {
    id: 'a1', user_id: 'u1', recipient_name: 'Ana Cruz', phone: '0917', label: 'Home',
    address_line: '12 Session Road', barangay: 'Irisan', city: 'Baguio City', province: 'Benguet',
    postal_code: null, is_default: true, created_at: '2026-01-01', delivery_instructions: 'Blue gate',
    delivery_latitude: 16.41, delivery_longitude: 120.59,
  }

  it('shows a chosen saved address as a summary and opens its fields on request', async () => {
    addressRows.current = [home]
    renderCheckout()
    expect(await screen.findByRole('button', { name: 'Edit this address' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Barangay')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Floors up from the ground')).toHaveValue(0)
    expect(screen.getByText('Blue gate')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit this address' }))
    expect(screen.getByLabelText('Barangay')).toHaveValue('Irisan')
    fireEvent.click(screen.getByRole('radio', { name: /Enter an address/ }))
    expect(screen.getByLabelText('Delivery address')).toBeInTheDocument()
  })

  it('places an order from the collapsed summary', async () => {
    addressRows.current = [home]
    renderCheckout()
    await screen.findByRole('button', { name: 'Edit this address' })
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('heading', { name: 'Order placed' })
    expect(placeOrder).toHaveBeenCalledWith('place_customer_order', expect.objectContaining({
      delivery_barangay: 'Irisan', instructions: 'Blue gate',
    }))
  })

  it('keeps the floors field visible with a saved address and sends the confirmed floors', async () => {
    addressRows.current = [home]
    renderCheckout()
    await screen.findByRole('button', { name: 'Edit this address' })
    fireEvent.change(screen.getByLabelText('Floors up from the ground'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('heading', { name: 'Order placed' })
    expect(placeOrder).toHaveBeenCalledWith('place_customer_order', expect.objectContaining({ delivery_floors: 3 }))
  })

  it('preselects the last payment method and still lets the customer change it', async () => {
    localStorage.setItem('water_delivery_last_payment_u1', 'gcash')
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    expect(screen.getByRole('radio', { name: /GCash/ })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: /Cash on delivery/ }))
    expect(screen.getByRole('radio', { name: /Cash on delivery/ })).toBeChecked()
  })

  it('remembers the payment method after an order', async () => {
    renderCheckout()
    await screen.findByDisplayValue(savedAddress)
    fireEvent.click(screen.getByRole('radio', { name: /Maya/ }))
    chooseBarangay()
    fireEvent.click(screen.getByRole('button', { name: /^Place order/ }))
    await screen.findByRole('heading', { name: 'Order placed' })
    expect(localStorage.getItem('water_delivery_last_payment_u1')).toBe('maya')
  })
})
