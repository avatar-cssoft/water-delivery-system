
import type { Product } from './api/products'

export type CartItem = {
  product: Product
  quantity: number
}

const CART_KEY = 'water_delivery_cart'
// Fired on this page after a cart write; other tabs get the "storage" event.
const CART_CHANGE = 'water-delivery-cart-change'

export function getCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_KEY)

    return saved ? (JSON.parse(saved) as CartItem[]) : []
  } catch {
    return []
  }
}

export function getCartCount(): number {
  const cart = getCart()
  return Array.isArray(cart)
    ? cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
    : 0
}

export function subscribeToCart(onChange: () => void): () => void {
  window.addEventListener(CART_CHANGE, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CART_CHANGE, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function saveCart(items: CartItem[]): void {
  localStorage.setItem(CART_KEY, JSON.stringify(items))
  window.dispatchEvent(new Event(CART_CHANGE))
}

export function addToCart(product: Product): boolean {
  const cart = getCart()

  const existingItem = cart.find(
    (item) => item.product.id === product.id,
  )

  if (product.listed === false || !product.available || (existingItem?.quantity ?? 0) >= product.stock) {
    return false
  }

  if (existingItem) {
    existingItem.product = product
    existingItem.quantity += 1
  } else {
    cart.push({
      product,
      quantity: 1,
    })
  }

  saveCart(cart)
  return true
}

/** Takes one unit out of the cart, removing the line when none are left. */
export function removeOneFromCart(productId: number): void {
  saveCart(getCart()
    .map((item) => item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item)
    .filter((item) => item.quantity > 0))
}

/**
 * Adds the items of an earlier order, using today's product data. Returns how
 * many units went in and how many couldn't (unlisted, removed or out of stock).
 */
export function addOrderToCart(
  items: { productId: number; quantity: number }[],
  products: Product[],
): { added: number; missed: number } {
  let added = 0
  let missed = 0
  for (const { productId, quantity } of items) {
    const product = products.find((candidate) => candidate.id === productId)
    for (let unit = 0; unit < quantity; unit += 1) {
      if (product && addToCart(product)) added += 1
      else missed += 1
    }
  }
  return { added, missed }
}

export function removeFromCart(productId: number): void {
  const cart = getCart().filter(
    (item) => item.product.id !== productId,
  )

  saveCart(cart)
}

export function clearCart(): void {
  localStorage.removeItem(CART_KEY)
  window.dispatchEvent(new Event(CART_CHANGE))
}
