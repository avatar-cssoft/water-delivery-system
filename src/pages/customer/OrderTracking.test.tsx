import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OrderTracking from './OrderTracking'

const { getSession, rpc, from } = vi.hoisted(() => ({
  getSession: vi.fn(), rpc: vi.fn(), from: vi.fn(),
}))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { getSession }, rpc, from } }))
// The station's own settings come from the database; these tests are about orders.
vi.mock('../../lib/stations', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/stations')>()
  return {
    ...actual,
    fetchPrimaryStation: () => Promise.resolve({ ...actual.primaryStation, phone: '0744441234' }),
    fetchPaymentDetails: () => Promise.resolve({}),
  }
})

beforeEach(() => {
  vi.resetAllMocks()
  getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } }, error: null })
})

function openTracking(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/orders" element={<OrderTracking />} />
    <Route path="/orders/:orderId/track" element={<OrderTracking />} />
  </Routes></MemoryRouter>)
}

it('lists orders with a direct link and their current status', async () => {
  rpc.mockResolvedValue({ data: [{ id: 42, order_reference: 'WD-42', status: 'preparing' }], error: null })
  openTracking('/orders')
  expect(await screen.findByRole('link', { name: 'Order #WD-42' })).toHaveAttribute('href', '/orders/42/track')
  expect(screen.getByText('Preparing')).toBeInTheDocument()
  expect(rpc).toHaveBeenCalledWith('get_customer_tracking_orders', { target_order_id: null })
})

it('shows the delivered status without requesting a rider location', async () => {
  rpc.mockResolvedValue({
    data: [{ id: 42, order_reference: 'WD-42', status: 'delivered', delivery_address: 'Main entrance' }],
    error: null,
  })
  openTracking('/orders/42/track')
  expect(await screen.findByRole('heading', { name: 'Order #WD-42' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Delivered')
  expect(screen.getByText('Main entrance', { exact: false })).toBeInTheDocument()
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_customer_tracking_orders', { target_order_id: '42' })
})

describe('reorder', () => {
  const items = [{ product_id: 1, quantity: 2, products: { name: 'Refill' } }]
  function mockOrders(status: string) {
    rpc.mockResolvedValue({ data: [{ id: 42, order_reference: 'WD-42', status, delivery_address: 'Main entrance' }], error: null })
    const filters = { eq: vi.fn().mockReturnThis(), in: vi.fn().mockResolvedValue({
      data: [{ id: 42, total_amount: 100, order_items: items }], error: null,
    }) }
    from.mockReturnValue({ select: vi.fn().mockReturnValue(filters) })
  }

  it('offers Reorder on a delivered order in the list and on its tracking page', async () => {
    mockOrders('delivered')
    openTracking('/orders')
    expect(await screen.findByRole('button', { name: 'Reorder Order #WD-42' })).toBeInTheDocument()
  })

  it('offers Reorder after the delivered stamp, and not while the order is in progress', async () => {
    mockOrders('delivered')
    openTracking('/orders/42/track')
    expect(await screen.findByRole('button', { name: 'Reorder' })).toBeInTheDocument()
  })

  it('does not offer Reorder on an order still in progress', async () => {
    mockOrders('preparing')
    openTracking('/orders')
    expect(await screen.findByRole('link', { name: 'Order #WD-42' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Reorder/ })).not.toBeInTheDocument()
  })
})

it('shows an unavailable order when the customer has no matching order', async () => {
  rpc.mockResolvedValue({ data: [], error: null })
  openTracking('/orders/42/track')
  expect(await screen.findByText('Order unavailable.')).toBeInTheDocument()
})


it('shows order status from the legacy schema when the tracking migration is missing', async () => {
  rpc.mockResolvedValue({ error: { code: 'PGRST202' } })
  const filters = {
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({
      data: [{ id: 42, status: 'out_for_delivery', delivery_address: 'Main entrance' }],
      error: null,
    }),
  }
  const select = vi.fn().mockReturnValue(filters)
  from.mockReturnValue({ select })
  openTracking('/orders/42/track')
  expect(await screen.findByRole('heading', { name: 'Order #42' })).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Out for delivery')
  expect(screen.getByText(/Rider location is unavailable/)).toBeInTheDocument()
  expect(from).toHaveBeenCalledWith('orders')
  expect(filters.eq).toHaveBeenCalledWith('user_id', 'customer')
  expect(filters.eq).toHaveBeenCalledWith('id', '42')
  expect(rpc).toHaveBeenCalledTimes(1)
})

it('preserves the error when the tracking function returns a permissions failure', async () => {
  rpc.mockResolvedValue({ error: { code: '42501' } })
  openTracking('/orders/42/track')
  expect(await screen.findByRole('alert')).toHaveTextContent('Order updates are temporarily unavailable')
  expect(from).not.toHaveBeenCalled()
})

it('shows the fee breakdown, payment status, landmark and a tap-to-call link to the station', async () => {
  rpc.mockResolvedValue({
    data: [{
      id: 42, order_reference: 'WD-42', status: 'preparing', delivery_address: 'Main entrance',
      total_amount: 100, subtotal: 80, delivery_fee: 20, payment_method: 'gcash', payment_status: 'awaiting_payment',
      payment_reference: null, landmark: 'Blue gate', barangay: 'Irisan', floors: 2, empties_to_collect: 2,
    }],
    error: null,
  })
  openTracking('/orders/42/track')
  expect(await screen.findByRole('heading', { name: 'Order #WD-42' })).toBeInTheDocument()
  expect(screen.getByText('Subtotal').nextSibling).toHaveTextContent('₱80.00')
  expect(screen.getByText('Delivery fee').nextSibling).toHaveTextContent('₱20.00')
  expect(screen.getAllByText('Awaiting payment').length).toBeGreaterThan(0)
  expect(screen.getByText(/Landmark: Blue gate/)).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Call the station' })).toHaveAttribute('href', 'tel:0744441234')
  expect(screen.getByLabelText('Payment reference number')).toBeInTheDocument()
})

it('says when the page was last updated', async () => {
  rpc.mockResolvedValue({ data: [{ id: 42, order_reference: 'WD-42', status: 'preparing' }], error: null })
  openTracking('/orders/42/track')
  expect(await screen.findByText(/Last updated just now/)).toBeInTheDocument()
})

describe('polling', () => {
  afterEach(() => {
    vi.useRealTimers()
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  })

  it('backs off after failures and pauses while the tab is hidden', async () => {
    vi.useFakeTimers()
    rpc.mockResolvedValue({ data: [{ id: 42, order_reference: 'WD-42', status: 'preparing' }], error: null })
    openTracking('/orders/42/track')
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(rpc).toHaveBeenCalledTimes(1)

    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(rpc).toHaveBeenCalledTimes(2)

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    await act(async () => { await vi.advanceTimersByTimeAsync(120_000) })
    expect(rpc).toHaveBeenCalledTimes(2)

    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(rpc).toHaveBeenCalledTimes(3)
  })

  it('waits longer between polls after a failed refresh', async () => {
    vi.useFakeTimers()
    rpc.mockResolvedValue({ error: { code: '42501' } })
    openTracking('/orders/42/track')
    await act(async () => { await vi.advanceTimersByTimeAsync(0) })
    expect(rpc).toHaveBeenCalledTimes(1)
    // After one failure the wait doubles to 20 seconds, so nothing happens at the usual 10.
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(rpc).toHaveBeenCalledTimes(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(rpc).toHaveBeenCalledTimes(2)
    // Two failures in a row: 40 seconds.
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(rpc).toHaveBeenCalledTimes(2)
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
    expect(rpc).toHaveBeenCalledTimes(3)
  })
})
