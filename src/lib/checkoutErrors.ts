import { MAX_LINE_QUANTITY } from './api/products'
import { formatClock } from './format'
import { isNetworkFailure } from './network'

export type CheckoutFailureKind =
  | 'login' | 'stock' | 'quantity' | 'minimum' | 'zone' | 'hours' | 'price'
  | 'invalid' | 'pending_limit' | 'input' | 'network' | 'unknown'

export type CheckoutFailure = {
  kind: CheckoutFailureKind
  message: string
  /** The product a stock or quantity error is about, when the server says which. */
  productId?: number
}

type RpcError = { message?: string; code?: string; details?: string | null; hint?: string | null }

const RETRY_NOTE = 'We couldn’t confirm your order. Try placing it again to check whether it went through.'

/**
 * Turns an error from place_customer_order into something a customer can act on. The
 * server answers with a code (CHECKOUT_*) and, for stock and quantity, the product.
 */
export function describeCheckoutError(
  error: unknown,
  products: { id: number; name: string }[] = [],
): CheckoutFailure {
  const rpc = (typeof error === 'object' && error ? error : {}) as RpcError
  const code = rpc.message?.trim() ?? ''

  if (code === 'CHECKOUT_LOGIN' || ['PGRST301', 'PGRST303'].includes(rpc.code ?? '')) {
    return { kind: 'login', message: 'Log in to place your order. Your cart is saved.' }
  }

  const productId = Number(rpc.details)
  const known = Number.isInteger(productId) && productId > 0 ? productId : undefined
  const name = products.find((product) => product.id === known)?.name ?? (rpc.hint?.trim() || 'one of your items')

  switch (code) {
    case 'CHECKOUT_STOCK':
      return {
        kind: 'stock', productId: known,
        message: `${name} is out of stock or has fewer left than your cart holds. Lower the quantity or remove it in your cart.`,
      }
    case 'CHECKOUT_QUANTITY':
      return {
        kind: 'quantity', productId: known,
        message: `You can order at most ${MAX_LINE_QUANTITY} of ${name} at a time. Lower the quantity in your cart.`,
      }
    case 'CHECKOUT_MINIMUM': {
      const minimum = Number(rpc.details)
      return {
        kind: 'minimum',
        message: Number.isInteger(minimum) && minimum > 0
          ? `The minimum order is ${minimum} ${minimum === 1 ? 'gallon' : 'gallons'}. Add more to your cart.`
          : 'Your order is below the station’s minimum. Add more to your cart.',
      }
    }
    case 'CHECKOUT_ZONE':
      return { kind: 'zone', message: 'The station doesn’t deliver to that barangay yet. Check the barangay, or choose another station.' }
    case 'CHECKOUT_HOURS': {
      const opens = /^\d{2}:\d{2}/.test(rpc.details ?? '') ? ` Orders open at ${formatClock(rpc.details!)}.` : ''
      return { kind: 'hours', message: `The station isn’t taking orders right now.${opens}` }
    }
    case 'CHECKOUT_PRICE':
      return { kind: 'price', message: 'Prices or fees changed. Review your cart and the total, then place your order again.' }
    case 'CHECKOUT_PENDING_LIMIT': {
      const limit = Number(rpc.details)
      const held = Number.isInteger(limit) && limit > 0 ? `${limit} open orders` : 'several open orders'
      return {
        kind: 'pending_limit',
        message: `You already have ${held} waiting to be delivered or paid. Wait for one to be completed, or contact the station, before placing another.`,
      }
    }
    case 'CHECKOUT_INPUT':
      return { kind: 'input', message: 'Something you typed is too long. Shorten your address, name, barangay or delivery notes and try again.' }
    case 'CHECKOUT_INVALID':
      return { kind: 'invalid', message: 'Something in the order isn’t valid. Check your address, barangay and payment choice.' }
    default:
      return {
        kind: isNetworkFailure(error) ? 'network' : 'unknown',
        message: isNetworkFailure(error)
          ? `The connection dropped. ${RETRY_NOTE}`
          : RETRY_NOTE,
      }
  }
}

/** Friendly text for the payment reference step. */
export function describePaymentError(error: unknown): string {
  const message = (typeof error === 'object' && error && 'message' in error ? String((error as RpcError).message) : '').trim()
  switch (message) {
    case 'PAYMENT_REFERENCE_USED':
      return 'That reference number is already used for another order. Check it and try again.'
    case 'PAYMENT_REFERENCE_INVALID':
      return 'Enter the reference number from your payment receipt (6 to 40 letters or numbers).'
    case 'PAYMENT_PROOF_INVALID':
    case 'PAYMENT_UNAVAILABLE':
      return 'This order can’t take a payment reference right now.'
    default:
      return isNetworkFailure(error)
        ? 'The connection dropped. Try sending the reference again.'
        : 'We couldn’t save your payment details. Try again.'
  }
}
