import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '../supabase'
import type { NewProduct } from '../validation/product'
import { withTimeout } from '../network'

// Row shape of public.products (supabase/migrations/water_project.sql).
// PostgREST can return numeric(10,2) as a number or a string.
export type ProductRow = {
  id: number
  name: string
  description: string | null
  price: number | string
  stock: number
  container_size: string
  is_listed?: boolean
  kind?: string | null
  max_quantity?: number | null
  product_price_tiers?: { min_quantity: number; unit_price: number | string }[] | null
}

export type ProductKind = 'refill' | 'new_container'

/** Bulk pricing: from `minQuantity` units, each costs `unitPrice`. */
export type PriceTier = { minQuantity: number; unitPrice: number }

export type Product = {
  id: number
  name: string
  description: string | null
  price: number
  stock: number
  containerSize: string
  available: boolean
  listed?: boolean
  /** Only set for new containers; a missing kind means a refill. */
  kind?: ProductKind
  /** The most units per order, when the station sets one below the default cap. */
  maxQuantity?: number
  /** Bulk prices, smallest quantity first. */
  tiers?: PriceTier[]
}

/** The most units of one product in an order unless the product says less. */
export const MAX_LINE_QUANTITY = 50

export const productKind = (product: Pick<Product, 'kind'>): ProductKind => product.kind ?? 'refill'

export const lineLimit = (product: Pick<Product, 'stock' | 'maxQuantity'>): number =>
  Math.max(0, Math.min(product.stock, product.maxQuantity ?? MAX_LINE_QUANTITY, MAX_LINE_QUANTITY))

/** The price of one unit when buying `quantity`, after any bulk tier. */
export function unitPriceFor(product: Pick<Product, 'price' | 'tiers'>, quantity: number): number {
  let price = product.price
  for (const tier of product.tiers ?? []) {
    if (quantity >= tier.minQuantity) price = tier.unitPrice
  }
  return price
}

const PRODUCT_COLUMNS = 'id, name, description, price, stock, container_size'
const EXTENDED_COLUMNS = `${PRODUCT_COLUMNS}, is_listed, kind, max_quantity, product_price_tiers(min_quantity, unit_price)`

export function toProduct(row: ProductRow): Product {
  const stock = Number(row.stock) || 0
  // Keep the known demo listing out of the preview before the visibility migration.
  const listed = row.is_listed ?? !(row.name.trim().toLowerCase() === 'sewage water' && Number(row.price) === 999999)

  const tiers = (row.product_price_tiers ?? [])
    .map((tier) => ({ minQuantity: Number(tier.min_quantity), unitPrice: Number(tier.unit_price) }))
    .filter((tier) => Number.isInteger(tier.minQuantity) && tier.minQuantity >= 2 && tier.unitPrice > 0)
    .sort((a, b) => a.minQuantity - b.minQuantity)
  const maxQuantity = Number(row.max_quantity)

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    stock,
    containerSize: row.container_size,
    available: stock > 0,
    ...(!listed && { listed: false }),
    ...(row.kind === 'new_container' && { kind: 'new_container' as const }),
    ...(Number.isInteger(maxQuantity) && maxQuantity > 0 && maxQuantity < MAX_LINE_QUANTITY && { maxQuantity }),
    ...(tiers.length > 0 && { tiers }),
  }
}

// 42703: undefined column. PGRST200 / PGRST204: PostgREST can't find the relation or column.
const MISSING_COLUMN_CODES = ['42703', 'PGRST200', 'PGRST204']

export async function getProducts(
  client: SupabaseClient = supabase,
): Promise<Product[]> {
  const result = await withTimeout(client
    .from('products')
    .select(EXTENDED_COLUMNS)
    .order('name'))

  // The database may not have the newer columns or the price tiers table yet.
  const { data, error } = MISSING_COLUMN_CODES.includes(result.error?.code ?? '')
    ? await withTimeout(client.from('products').select(`${PRODUCT_COLUMNS}, is_listed`).order('name'))
    : result
  const fallback = error && MISSING_COLUMN_CODES.includes(error.code ?? '')
    ? await withTimeout(client.from('products').select(PRODUCT_COLUMNS).order('name'))
    : { data, error }
  if (fallback.error) {
    throw new Error(fallback.error.message)
  }

  return (fallback.data ?? []).map((row) => toProduct(row as unknown as ProductRow))
}

// Postgres error raised when a row-level security policy blocks a write.
const RLS_VIOLATION = '42501'

export async function createProduct(
  product: NewProduct,
  client: SupabaseClient = supabase,
): Promise<Product> {
  const { data, error } = await client
    .from('products')
    .insert({
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      container_size: product.containerSize,
    })
    .select(PRODUCT_COLUMNS)
    .single()

  if (error) {
    if (error.code === RLS_VIOLATION) {
      throw new Error('Only admins can add products.')
    }
    throw new Error(error.message)
  }

  return toProduct(data as ProductRow)
}

export type ProductChange =
  | { type: 'upsert'; product: Product }
  | { type: 'delete'; id: number }

/**
 * Calls onChange whenever a product is added, edited, or deleted, using Supabase
 * Realtime. The products table must be in the supabase_realtime publication.
 * Returns a function that stops listening.
 */
export function subscribeToProducts(
  onChange: (change: ProductChange) => void,
  client: SupabaseClient = supabase,
): () => void {
  const channel = client
    .channel('public:products')
    .on<ProductRow>(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          if (payload.old.id !== undefined) {
            onChange({ type: 'delete', id: payload.old.id })
          }
        } else {
          onChange({ type: 'upsert', product: toProduct(payload.new) })
        }
      },
    )
    .subscribe()

  return () => {
    void client.removeChannel(channel)
  }
}

/** Applies a realtime change to a product list, keeping it sorted by name like getProducts. */
export function applyProductChange(products: Product[], change: ProductChange): Product[] {
  if (change.type === 'delete') {
    return products.filter((product) => product.id !== change.id)
  }

  // Realtime rows carry no price tiers, so keep the ones already loaded.
  const existing = products.find((product) => product.id === change.product.id)
  const next = !change.product.tiers && existing?.tiers
    ? { ...change.product, tiers: existing.tiers }
    : change.product

  return [...products.filter((product) => product.id !== change.product.id), next].sort(
    (a, b) => a.name.localeCompare(b.name),
  )
}

export { formatPrice } from '../format'

export function formatContainerSize(size: string): string {
  const match = size.trim().match(/^(\d+(?:\.\d+)?)\s+(gallons?|liters?|milliliters?)$/i)
  if (!match) return size
  const unit = match[2].toLowerCase().replace(/s$/, '')
  const quantity = Number(match[1])
  return `${quantity} ${unit}${quantity === 1 ? '' : 's'}`
}
