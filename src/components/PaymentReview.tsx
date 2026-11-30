import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { paymentLabel, paymentStatusLabel } from '../lib/payment'
import { signedProofUrl } from '../lib/paymentProof'

type PaymentRow = {
  payment_method: string | null
  payment_status: string | null
  payment_reference: string | null
  payment_proof_path: string | null
}

/**
 * Staff view of one order's payment. It loads only when opened, shows the reference the
 * customer sent and a short-lived link to their screenshot, and lets staff confirm or
 * reject the payment. Staff still compare it with the station's own GCash/Maya record.
 */
export default function PaymentReview({ orderId }: { orderId: number }) {
  const [open, setOpen] = useState(false)
  const [row, setRow] = useState<PaymentRow | null>(null)
  const [proofUrl, setProofUrl] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    setMessage('')
    const { data, error } = await supabase.from('orders')
      .select('payment_method, payment_status, payment_reference, payment_proof_path')
      .eq('id', orderId)
      .maybeSingle()
    if (error || !data) {
      setMessage('Payment details are unavailable. The payment migration may not be applied yet.')
      return
    }
    const loaded = data as PaymentRow
    setRow(loaded)
    setProofUrl(loaded.payment_proof_path ? await signedProofUrl(loaded.payment_proof_path) : null)
  }

  async function decide(next: 'paid' | 'failed') {
    setBusy(true)
    setMessage('')
    const { error } = await supabase.rpc('set_order_payment_status', { target_order_id: orderId, next_status: next })
    setBusy(false)
    if (error) {
      setMessage('The payment status could not be changed.')
      return
    }
    setMessage(next === 'paid' ? 'Marked as paid.' : 'Marked as not received.')
    await load()
  }

  return (
    <div className="payment-review">
      <button
        type="button"
        className="btn-text"
        aria-expanded={open}
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next && !row) void load()
        }}
      >
        {open ? 'Hide payment' : 'Payment'}
      </button>
      {open && (
        <div className="stack">
          {row && (
            <p>
              {paymentLabel(row.payment_method)} · {paymentStatusLabel(row.payment_status, row.payment_method)}
              {row.payment_reference && <> · Reference <strong>{row.payment_reference}</strong></>}
            </p>
          )}
          {proofUrl && <a href={proofUrl} target="_blank" rel="noreferrer noopener">Open receipt screenshot (link expires in 2 minutes)</a>}
          {row && row.payment_status !== 'paid' && (
            <div className="actions">
              <button type="button" className="btn" disabled={busy} onClick={() => void decide('paid')}>Mark paid</button>
              {row.payment_method !== 'cod' && (
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void decide('failed')}>Not received</button>
              )}
            </div>
          )}
          <div role="status">{message && <p>{message}</p>}</div>
        </div>
      )}
    </div>
  )
}
