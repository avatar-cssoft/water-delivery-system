import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../lib/api/products'
import { getCart, saveCart } from '../../lib/cart'
import { primaryStation } from '../../lib/stations'
import Cart from './Cart'

const { getProducts } = vi.hoisted(() => ({ getProducts: vi.fn<() => Promise<Product[]>>() }))

vi.mock('../../lib/api/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/products')>()),
  getProducts: () => getProducts(),
}))
const { fetchPrimaryStation } = vi.hoisted(() => ({ fetchPrimaryStation: vi.fn() }))

vi.mock('../../lib/stations', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/stations')>()),
  fetchPrimaryStation: () => fetchPrimaryStation(),
}))
vi.mock('../../lib/supabase', () => ({ supabase: {} }))
vi.mock('../../components/useNavRole', () => ({ useNavRole: () => ({ role: 'customer', department: null }) }))

const round: Product = {
  id: 1, name: 'Round gallon refill', description: null, price: 30, stock: 12, containerSize: '5 gal', available: true,
}

async function renderCart(products: Product[] = [round]) {
  getProducts.mockResolvedValue(products)
  render(<MemoryRouter><Cart /></MemoryRouter>)
  await act(async () => {})
}

beforeEach(() => {
  localStorage.clear()
  getProducts.mockReset()
  fetchPrimaryStation.mockReset()
  fetchPrimaryStation.mockResolvedValue(primaryStation)
})

describe('Cart', () => {
  it('tells the customer how many more gallons reach the minimum and holds back checkout', async () => {
    saveCart([{ product: round, quantity: 1 }])
    await renderCart()
    expect(screen.getAllByText('Add 1 more gallon to reach the 2-gallon minimum.').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: 'Checkout' })).not.toBeInTheDocument()
  })

  it('offers checkout once the minimum is met', async () => {
    saveCart([{ product: round, quantity: 2 }])
    await renderCart()
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')
  })

  it('refreshes prices and stock on load and highlights what changed', async () => {
    saveCart([{ product: round, quantity: 3 }])
    await renderCart([{ ...round, price: 33, stock: 3 }])
    expect(screen.getByText('Price changed from ₱30.00 to ₱33.00.')).toBeInTheDocument()
    expect(screen.getByText('Stock changed from 12 to 3.')).toBeInTheDocument()
    expect(getCart()[0].product.price).toBe(33)
  })

  it('shows the bulk price on the line', async () => {
    const bulk = { ...round, tiers: [{ minQuantity: 5, unitPrice: 28 }] }
    saveCart([{ product: bulk, quantity: 5 }])
    await renderCart([bulk])
    expect(screen.getByText('5 × ₱28.00 (bulk price)')).toBeInTheDocument()
    expect(screen.getByText('₱140.00', { selector: '.line-total' })).toBeInTheDocument()
  })

  it('lets the customer undo removing a whole line', async () => {
    saveCart([{ product: round, quantity: 4 }])
    await renderCart()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Round gallon refill' }))
    expect(getCart()).toHaveLength(0)
    expect(screen.getByText('Removed Round gallon refill from your cart.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(getCart()).toEqual([{ product: round, quantity: 4 }])
    expect(screen.getByRole('group', { name: 'Round gallon refill quantity' })).toBeInTheDocument()
  })

  it('announces what a reorder could not add', async () => {
    saveCart([{ product: round, quantity: 2 }])
    getProducts.mockResolvedValue([round])
    render(
      <MemoryRouter initialEntries={[{ pathname: '/cart', state: { notice: 'Added 4 of 5 from your last order.' } }]}>
        <Cart />
      </MemoryRouter>,
    )
    await act(async () => {})
    expect(screen.getByRole('alert')).toHaveTextContent('Added 4 of 5 from your last order.')
  })

  it('keeps the delivery fee at checkout while the station data is the built-in fallback', async () => {
    saveCart([{ product: round, quantity: 2 }])
    await renderCart()
    expect(screen.getByText('Set at checkout')).toBeInTheDocument()
    expect(screen.queryByText(/Estimated total/)).not.toBeInTheDocument()
  })

  it('shows the live delivery fee and an estimated ground-floor total', async () => {
    fetchPrimaryStation.mockResolvedValue({ ...primaryStation, deliveryFee: 25, floorSurcharge: 15 })
    saveCart([{ product: round, quantity: 2 }])
    await renderCart()
    expect(screen.getByText('Delivery').nextSibling).toHaveTextContent('₱25.00')
    expect(screen.getByText('Estimated total, ground floor').nextSibling).toHaveTextContent('₱85.00')
    expect(screen.getByText(/\+ ₱15\.00 per floor up/)).toBeInTheDocument()
    expect(screen.queryByText('Set at checkout')).not.toBeInTheDocument()
  })
})
