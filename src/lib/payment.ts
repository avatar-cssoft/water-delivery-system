import { supabase } from './supabase'
import { withTimeout } from './network'
import type { PaymentDetails } from './stations'

export type PaymentMethod = 'cod' | 'gcash' | 'maya' | 'bank_transfer'
export type PaymentStatus = 'unpaid' | 'awaiting_payment' | 'verifying' | 'paid' | 'failed'

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; summary: string }[] = [
  { id: 'cod', label: 'Cash on delivery', summary: 'Pay the rider in cash when your water arrives.' },
  { id: 'gcash', label: 'GCash', summary: 'Send the payment to the station’s GCash number, then enter the reference number.' },
  { id: 'maya', label: 'Maya', summary: 'Send the payment to the station’s Maya number, then enter the reference number.' },
  { id: 'bank_transfer', label: 'Bank transfer', summary: 'Transfer to the station’s bank account, then enter the reference number.' },
]

export const paymentLabel = (method: string | null | undefined) =>
  PAYMENT_METHODS.find((entry) => entry.id === method)?.label ?? 'Cash on delivery'

export const isDigitalPayment = (method: string | null | undefined) =>
  method === 'gcash' || method === 'maya' || method === 'bank_transfer'

/** What the customer should do next, by payment method. */
export function nextStepText(method: PaymentMethod, total: number, details: PaymentDetails = {}): string {
  if (method === 'cod') {
    return `Prepare exact change if you can. The rider collects ₱${total.toFixed(2)} when your water arrives.`
  }
  const where = method === 'gcash' ? details.gcash && `GCash number ${details.gcash}`
    : method === 'maya' ? details.maya && `Maya number ${details.maya}`
      : details.bank
  const destination = where || 'the station’s number, which the station will send you'
  return `Pay ₱${total.toFixed(2)} to ${destination}, then enter the reference number from your receipt. Your order shows “Awaiting payment” until the station confirms it.`
}

/** Plain-words payment status, shown next to the order status. */
export function paymentStatusLabel(status: string | null | undefined, method?: string | null): string {
  switch (status) {
    case 'paid': return 'Paid'
    case 'verifying': return 'Payment being checked'
    case 'failed': return 'Payment not confirmed'
    case 'awaiting_payment': return 'Awaiting payment'
    default: return method && method !== 'cod' ? 'Awaiting payment' : 'Pay on delivery'
  }
}

/** Sends the reference number (and, optionally, an uploaded proof) for an order. */
export async function submitPaymentReference(orderId: number, reference: string, proofPath?: string | null) {
  const { error } = await withTimeout(supabase.rpc('submit_payment_proof', {
    target_order_id: orderId,
    reference,
    proof_path: proofPath ?? null,
  }))
  if (error) throw error
}
