import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from './api/products'
import {
  clearSessionData, getCart, parseCart, restoreLine, saveCart, setCartOwner, tryAddToCart,
} from './cart'

// CI has no Supabase env vars, so stub the client these modules import.
vi.mock('./supabase', () => ({ supabase: {} }))

const round: Product = {
  id: 1, name: 'Round gallon refill', description: null, price: 30, stock: 100, containerSize: '5 gal', available: true,
}
const slim: Product = { ...round, id: 2, name: 'Slim gallon refill' }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  setCartOwner(null)
})

describe('getCart shape validation', () => {
  const put = (value: unknown) => localStorage.setItem('water_delivery_cart', JSON.stringify(value))

  it('drops lines with negative, decimal or missing quantities', () => {
    put([
      { product: round, quantity: -2 },
      { product: round, quantity: 1.5 },
      { product: round },
      { product: slim, quantity: 2 },
    ])
    expect(getCart()).toEqual([{ product: slim, quantity: 2 }])
  })

  it('drops lines whose product is not shaped like a product', () => {
    put([
      { product: { id: 'x', name: 'Fake', price: 1, stock: 1, containerSize: '5 gal' }, quantity: 1 },
      { product: { id: 3, name: 'Free', price: -5, stock: 1, containerSize: '5 gal' }, quantity: 1 },
      { product: null, quantity: 1 },
      'junk',
      null,
      { product: round, quantity: 1 },
    ])
    expect(getCart()).toEqual([{ product: round, quantity: 1 }])
  })

  it('keeps only the first line for a repeated product and caps huge quantities', () => {
    put([{ product: round, quantity: 3 }, { product: round, quantity: 9 }, { product: slim, quantity: 5000 }])
    expect(getCart()).toEqual([{ product: round, quantity: 3 }, { product: slim, quantity: 50 }])
  })

  it('returns an empty cart for unreadable storage or a non-array value', () => {
    localStorage.setItem('water_delivery_cart', '{not json')
    expect(getCart()).toEqual([])
    put({ product: round, quantity: 1 })
    expect(getCart()).toEqual([])
    expect(parseCart('nope')).toEqual([])
  })

  it('applies a product-specific cap lower than 50', () => {
    expect(parseCart([{ product: { ...round, maxQuantity: 10 }, quantity: 30 }])[0].quantity).toBe(10)
  })
})

describe('cart limits', () => {
  it('stops at the 50 per line cap even when stock allows more', () => {
    for (let unit = 0; unit < 50; unit += 1) expect(tryAddToCart(round)).toBe('added')
    expect(tryAddToCart(round)).toBe('limit')
    expect(getCart()[0].quantity).toBe(50)
  })

  it('says why an item could not be added', () => {
    expect(tryAddToCart({ ...round, stock: 0, available: false })).toBe('unavailable')
    expect(tryAddToCart({ ...round, stock: 1 })).toBe('added')
    expect(tryAddToCart({ ...round, stock: 1 })).toBe('stock')
  })

  it('puts a removed line back where it was', () => {
    saveCart([{ product: round, quantity: 1 }, { product: slim, quantity: 2 }])
    const [first] = getCart()
    saveCart(getCart().slice(1))
    restoreLine(first, 0)
    expect(getCart().map(line => line.product.id)).toEqual([1, 2])
  })
})

describe('a cart for each customer', () => {
  it('keeps one cart per signed-in user, apart from the guest cart', () => {
    saveCart([{ product: round, quantity: 1 }])
    setCartOwner('alice')
    expect(getCart()).toHaveLength(1) // the guest cart merged into Alice's
    saveCart([{ product: round, quantity: 4 }])
    setCartOwner('bob')
    expect(getCart()).toEqual([])
    setCartOwner('alice')
    expect(getCart()).toEqual([{ product: round, quantity: 4 }])
  })

  it('merges the guest cart into the account cart on sign-in', () => {
    setCartOwner('alice')
    saveCart([{ product: round, quantity: 3 }])
    setCartOwner(null)
    saveCart([{ product: round, quantity: 2 }, { product: slim, quantity: 1 }])
    setCartOwner('alice')
    expect(getCart()).toEqual([{ product: round, quantity: 5 }, { product: slim, quantity: 1 }])
    expect(localStorage.getItem('water_delivery_cart')).toBeNull()
  })

  it('clears the cart, the pending checkout request and cached addresses on logout', () => {
    setCartOwner('alice')
    saveCart([{ product: round, quantity: 2 }])
    localStorage.setItem('water_delivery_checkout_alice', '{}')
    localStorage.setItem('water_delivery_addresses', '[]')
    sessionStorage.setItem('water_delivery_checkout_alice', '{}')
    localStorage.setItem('accessibility-theme', 'dark')
    clearSessionData()
    expect(getCart()).toEqual([])
    setCartOwner('alice')
    expect(getCart()).toEqual([])
    expect(localStorage.getItem('water_delivery_checkout_alice')).toBeNull()
    expect(localStorage.getItem('water_delivery_addresses')).toBeNull()
    expect(sessionStorage.getItem('water_delivery_checkout_alice')).toBeNull()
    // Display preferences are not personal data and stay.
    expect(localStorage.getItem('accessibility-theme')).toBe('dark')
  })
})
