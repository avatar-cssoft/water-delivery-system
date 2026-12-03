import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Home from './Home'

const { getSession, fetchCustomerOrders, fetchOrderDetails } = vi.hoisted(() => ({
  getSession: vi.fn(), fetchCustomerOrders: vi.fn(), fetchOrderDetails: vi.fn(),
}))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession } } }))
vi.mock('../components/useNavRole', () => ({ useNavRole: () => ({ role: 'customer', department: null }) }))
vi.mock('../lib/orders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/orders')>()),
  fetchCustomerOrders,
  fetchOrderDetails,
}))

function renderHome() {
  render(<MemoryRouter><Home /></MemoryRouter>)
}

describe('Stations page for a signed-in customer', () => {
  it('holds the Suki Card slot with a skeleton, then shows the Suki Card with Reorder first', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } }, error: null })
    fetchCustomerOrders.mockResolvedValue({ orders: [{ id: 7, order_reference: 'WD-7', status: 'delivered' }] })
    fetchOrderDetails.mockResolvedValue(new Map([[7, { items: [{ productId: 1, quantity: 2, name: 'Refill' }] }]]))
    renderHome()

    expect(screen.getByText('Loading your orders…')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find your water station')

    expect(await screen.findByRole('button', { name: 'Reorder' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ready for your next refill?')
    expect(screen.queryByText('Loading your orders…')).not.toBeInTheDocument()

    const suki = screen.getByRole('region', { name: 'Your stations' })
    const check = screen.getByLabelText('Does the station deliver to you?')
    // The Suki Card comes before the delivery check.
    expect(suki.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps stations first for a customer with no orders', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } }, error: null })
    fetchCustomerOrders.mockResolvedValue({ orders: [] })
    fetchOrderDetails.mockResolvedValue(new Map())
    renderHome()
    await vi.waitFor(() => expect(screen.queryByText('Loading your orders…')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find your water station')
    expect(screen.queryByRole('button', { name: 'Reorder' })).not.toBeInTheDocument()
  })
})
