import { MAX_LINE_QUANTITY, lineLimit, type Product } from './api/products'

export type CartItem = {
  product: Product
  quantity: number
}

// Guests use the plain key. Signed-in customers get one cart each, so the next person
// on a shared phone never inherits it.
const GUEST_CART_KEY = 'water_delivery_cart'
const CART_KEY_PREFIX = 'water_delivery_cart:'
// Fired on this page after a cart write; other tabs get the "storage" event.
const CART_CHANGE = 'water-delivery-cart-change'

let cartOwner: string | null = null

function cartKey(owner: string | null = cartOwner): string {
  return owner ? `${CART_KEY_PREFIX}${owner}` : GUEST_CART_KEY
}

/**
 * Whose cart is in use. When a guest signs in, what they put in the cart before
 * logging in is merged into their own cart.
 */
export function setCartOwner(userId: string | null): void {
  if (userId === cartOwner) return
  const guestCart = readCart(GUEST_CART_KEY)
  cartOwner = userId
  if (userId && guestCart.length > 0) {
    const own = readCart(cartKey(userId))
    const merged = [...own]
    for (const line of guestCart) {
      const existing = merged.find((item) => item.product.id === line.product.id)
      if (existing) {
        existing.quantity = Math.min(existing.quantity + line.quantity, capFor(existing.product))
        existing.product = line.product
      } else {
        merged.push(line)
      }
    }
    writeCart(cartKey(userId), merged)
    safely(() => localStorage.removeItem(GUEST_CART_KEY))
  }
  window.dispatchEvent(new Event(CART_CHANGE))
}

export function getCartOwner(): string | null {
  return cartOwner
}

function safely(action: () => void): void {
  try {
    action()
  } catch {
    // Storage can be blocked or full; the cart then lives only until the page closes.
  }
}

const capFor = (product: Product) => Math.max(1, Math.min(MAX_LINE_QUANTITY, product.maxQuantity ?? MAX_LINE_QUANTITY))

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A product read from storage, or null when it isn't shaped like one. */
function parseProduct(value: unknown): Product | null {
  if (!isRecord(value)) return null
  const { id, name, price, stock, containerSize, available, description } = value
  if (!Number.isInteger(id) || (id as number) < 1) return null
  if (typeof name !== 'string' || !name.trim() || typeof containerSize !== 'string') return null
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return null
  if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0) return null

  const product: Product = {
    id: id as number,
    name,
    description: typeof description === 'string' ? description : null,
    price,
    stock,
    containerSize,
    available: typeof available === 'boolean' ? available : stock > 0,
  }
  if (value.listed === false) product.listed = false
  if (value.kind === 'new_container') product.kind = 'new_container'
  if (Number.isInteger(value.maxQuantity) && (value.maxQuantity as number) > 0) {
    product.maxQuantity = value.maxQuantity as number
  }
  if (Array.isArray(value.tiers)) {
    const tiers = value.tiers.flatMap((tier) => isRecord(tier)
      && Number.isInteger(tier.minQuantity) && (tier.minQuantity as number) >= 2
      && typeof tier.unitPrice === 'number' && Number.isFinite(tier.unitPrice) && tier.unitPrice > 0
      ? [{ minQuantity: tier.minQuantity as number, unitPrice: tier.unitPrice }] : [])
    if (tiers.length > 0) product.tiers = tiers.sort((a, b) => a.minQuantity - b.minQuantity)
  }
  return product
}

/**
 * Keeps only well-formed lines: a real product, a whole quantity of at least 1 (and at
 * most the line cap), and one line per product. Anything else in storage is dropped,
 * because localStorage can be edited by the customer or left over from an older version.
 */
export function parseCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return []
  const lines: CartItem[] = []
  for (const entry of value) {
    if (!isRecord(entry)) continue
    const product = parseProduct(entry.product)
    const quantity = entry.quantity
    if (!product || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) continue
    if (lines.some((line) => line.product.id === product.id)) continue
    lines.push({ product, quantity: Math.min(quantity, capFor(product)) })
  }
  return lines
}

function readCart(key: string): CartItem[] {
  try {
    const saved = localStorage.getItem(key)
    return saved ? parseCart(JSON.parse(saved)) : []
  } catch {
    return []
  }
}

function writeCart(key: string, items: CartItem[]): void {
  safely(() => localStorage.setItem(key, JSON.stringify(items)))
}

export function getCart(): CartItem[] {
  return readCart(cartKey())
}

export function getCartCount(): number {
  return getCart().reduce((sum, item) => sum + item.quantity, 0)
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
  writeCart(cartKey(), parseCart(items))
  window.dispatchEvent(new Event(CART_CHANGE))
}

export type AddResult = 'added' | 'unavailable' | 'stock' | 'limit'

/** Adds one unit and says why it couldn't, so the page can explain. */
export function tryAddToCart(product: Product): AddResult {
  const cart = getCart()
  const existingItem = cart.find((item) => item.product.id === product.id)
  const inCart = existingItem?.quantity ?? 0

  if (product.listed === false || !product.available || product.stock <= 0) return 'unavailable'
  if (inCart >= product.stock) return 'stock'
  if (inCart >= lineLimit(product)) return 'limit'

  if (existingItem) {
    existingItem.product = product
    existingItem.quantity += 1
  } else {
    cart.push({ product, quantity: 1 })
  }

  saveCart(cart)
  return 'added'
}

export function addToCart(product: Product): boolean {
  return tryAddToCart(product) === 'added'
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

/** Puts a removed line back where it was (the Undo after "Remove"). */
export function restoreLine(line: CartItem, index: number): void {
  const cart = getCart().filter((item) => item.product.id !== line.product.id)
  cart.splice(Math.min(index, cart.length), 0, line)
  saveCart(cart)
}

export function clearCart(): void {
  safely(() => localStorage.removeItem(cartKey()))
  window.dispatchEvent(new Event(CART_CHANGE))
}

/**
 * Removes what a signed-in customer left on this device: their cart, a pending checkout
 * request and any cached addresses. Called on logout so the next person starts clean.
 */
export function clearSessionData(): void {
  safely(() => {
    const doomed: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key && (key.startsWith(GUEST_CART_KEY) || key.startsWith('water_delivery_checkout_')
        || key.startsWith('water_delivery_addresses'))) doomed.push(key)
    }
    doomed.forEach((key) => localStorage.removeItem(key))
    const sessionDoomed: string[] = []
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (key && key.startsWith('water_delivery_')) sessionDoomed.push(key)
    }
    sessionDoomed.forEach((key) => sessionStorage.removeItem(key))
  })
  cartOwner = null
  window.dispatchEvent(new Event(CART_CHANGE))
}
