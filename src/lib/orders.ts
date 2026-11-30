import { supabase } from './supabase'
import { withTimeout } from './network'

export type CustomerOrder = {
  id: number
  order_reference: string | null
  status: string
  order_date: string | null
  tracking_updated_at?: string | null
  delivery_address: string
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  /** The fields below arrive once the station-domain migration is applied. */
  total_amount?: number | string | null
  subtotal?: number | string | null
  delivery_fee?: number | string | null
  payment_method?: string | null
  payment_status?: string | null
  payment_reference?: string | null
  landmark?: string | null
  barangay?: string | null
  floors?: number | null
  empties_to_collect?: number | null
}

export type OrderItem = { productId: number; quantity: number; name: string | null }

export type OrderDetails = {
  total: number | null
  instructions: string | null
  cancellationReason: string | null
  items: OrderItem[]
}

/** The signed-in customer's orders, newest first. `legacy` means no tracking migration. */
export async function fetchCustomerOrders(userId: string, orderId?: string) {
  const tracking = await withTimeout(supabase.rpc('get_customer_tracking_orders', {
    target_order_id: orderId ?? null,
  }))

  if (tracking.error?.code === 'PGRST202') {
    let legacyOrders = supabase.from('orders')
      .select('id, order_reference, status, order_date, delivery_address')
      .eq('user_id', userId)
    if (orderId) legacyOrders = legacyOrders.eq('id', orderId)
    const fallback = await withTimeout(legacyOrders.order('id', { ascending: false }))
    if (fallback.error) throw fallback.error
    return { orders: (fallback.data ?? []) as CustomerOrder[], legacy: true }
  }

  if (tracking.error) throw tracking.error
  return { orders: (tracking.data ?? []) as CustomerOrder[], legacy: false }
}

type DetailRow = {
  id: number
  total_amount?: number | string | null
  delivery_instructions?: string | null
  order_items?: {
    product_id: number
    quantity: number
    products?: { name: string } | { name: string }[] | null
  }[] | null
}

const ITEM_COLUMNS = 'order_items(product_id, quantity, products(name))'
// Postgres "undefined column": the database is missing an optional column.
const UNDEFINED_COLUMN = '42703'

/**
 * Totals, items and notes the tracking function doesn't return. Read-only, and
 * optional: if the database doesn't allow it, orders still show without them.
 */
export async function fetchOrderDetails(
  userId: string,
  orders: Pick<CustomerOrder, 'id' | 'status'>[],
): Promise<Map<number, OrderDetails>> {
  const details = new Map<number, OrderDetails>()
  if (orders.length === 0) return details

  try {
    const ids = orders.map((order) => order.id)
    const read = (columns: string) => supabase.from('orders')
      .select(columns)
      .eq('user_id', userId)
      .in('id', ids)
    let result = await read(`id, total_amount, delivery_instructions, ${ITEM_COLUMNS}`)
    if (result.error?.code === UNDEFINED_COLUMN) result = await read(`id, total_amount, ${ITEM_COLUMNS}`)
    if (result.error) return details

    for (const row of (result.data ?? []) as unknown as DetailRow[]) {
      details.set(row.id, {
        total: row.total_amount == null ? null : Number(row.total_amount),
        instructions: row.delivery_instructions ?? null,
        cancellationReason: null,
        items: (row.order_items ?? []).map((item) => {
          const product = Array.isArray(item.products) ? item.products[0] : item.products
          return { productId: item.product_id, quantity: item.quantity, name: product?.name ?? null }
        }),
      })
    }
  } catch {
    return details
  }

  const cancelled = orders.filter((order) => orderState(order.status) === 'cancelled').map((order) => order.id)
  if (cancelled.length === 0) return details

  // Asked for separately: older databases don't have this column.
  try {
    const result = await supabase.from('orders')
      .select('id, cancellation_reason')
      .eq('user_id', userId)
      .in('id', cancelled)
    for (const row of (result.data ?? []) as unknown as { id: number; cancellation_reason: string | null }[]) {
      const entry = details.get(row.id)
      if (entry) entry.cancellationReason = row.cancellation_reason
    }
  } catch {
    return details
  }

  return details
}

const STATUS_ALIASES: Record<string, string> = {
  confirmed: 'preparing', processing: 'preparing', completed: 'delivered', canceled: 'cancelled',
}

export const TRACKING_STEPS = ['pending', 'preparing', 'out_for_delivery', 'delivered']

/** Index in TRACKING_STEPS, or -1 for cancelled and unknown statuses. */
export function trackingStep(status: string): number {
  return TRACKING_STEPS.indexOf(STATUS_ALIASES[status] ?? status)
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: 'Order placed', confirmed: 'Confirmed', processing: 'Preparing', preparing: 'Preparing',
    out_for_delivery: 'Out for delivery', delivered: 'Delivered', completed: 'Delivered',
    cancelled: 'Cancelled', canceled: 'Cancelled', failed: 'Failed',
  }
  return labels[status] ?? status.replaceAll('_', ' ')
}

export function orderState(status: string): 'delivered' | 'active' | 'cancelled' {
  const normalized = STATUS_ALIASES[status] ?? status
  if (normalized === 'delivered') return 'delivered'
  if (normalized === 'cancelled' || normalized === 'failed') return 'cancelled'
  return 'active'
}

/** The first word of a name, or undefined when there is none (riders see no surnames). */
export function firstName(name: string | null | undefined): string | undefined {
  return name?.trim().split(/\s+/)[0] || undefined
}

/** "just now", "3 min ago", "2 hours ago". */
export function updatedAgo(from: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - from) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
}

export const orderReference = (order: Pick<CustomerOrder, 'id' | 'order_reference'>) =>
  `Order #${order.order_reference ?? order.id}`

export function shortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** A stamp's accessible name, e.g. "Delivered 28 Nov". */
export function stampLabel(order: CustomerOrder): string {
  const delivered = orderState(order.status) === 'delivered'
  const date = (delivered ? order.tracking_updated_at : null) ?? order.order_date
  if (!date) return statusLabel(order.status)
  return delivered && order.tracking_updated_at
    ? `Delivered ${shortDate(date)}`
    : `${statusLabel(order.status)}, ordered ${shortDate(date)}`
}

export function itemSummary(items: OrderItem[]): string {
  return items.map((item) => `${item.quantity} × ${item.name ?? 'Item'}`).join(', ')
}
