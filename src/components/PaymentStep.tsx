import { useId, useState, type FormEvent } from 'react'
import { ErrorCard, FieldError } from './Feedback'
import { useOnlineStatus } from './useOnlineStatus'
import { describePaymentError } from '../lib/checkoutErrors'
import { formatPrice } from '../lib/format'
import {
  isDigitalPayment,
  nextStepText,
  paymentLabel,
  paymentStatusLabel,
  submitPaymentReference,
  type PaymentMethod,
} from '../lib/payment'
import { ProofRejected, checkProofFile, uploadPaymentProof } from '../lib/paymentProof'
import type { PaymentDetails } from '../lib/stations'

/**
 * What happens next for a payment. Cash on delivery only needs a reminder. GCash, Maya and
 * bank transfer ask for the reference number (and, optionally, a screenshot), then show
 * the order as being checked until the station confirms it.
 */
export default function PaymentStep({ orderId, userId, method, status, total, reference, details, onSent }: {
  orderId: number
  userId: string
  method: string | null | undefined
  status: string | null | undefined
  total: number
  reference?: string | null
  details?: PaymentDetails
  onSent?: () => void
}) {
  const online = useOnlineStatus()
  const referenceId = useId()
  const proofId = useId()
  const [value, setValue] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState('')
  const [fieldProblem, setFieldProblem] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const digital = isDigitalPayment(method)
  const label = paymentStatusLabel(status, method)
  const needsReference = digital && (status === 'awaiting_payment' || status === 'failed') && !sent

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    const clean = value.trim().toUpperCase()
    setProblem('')
    if (!/^[A-Z0-9-]{6,40}$/.test(clean)) {
      setFieldProblem('Enter the reference number from your receipt (6 to 40 letters or numbers).')
      document.getElementById(referenceId)?.focus()
      return
    }
    setFieldProblem('')
    setSending(true)
    try {
      let path: string | null = null
      if (file) {
        const check = await checkProofFile(file)
        if (!check.ok) {
          setFieldProblem(check.error)
          document.getElementById(proofId)?.focus()
          return
        }
        path = await uploadPaymentProof(userId, orderId, file)
      }
      await submitPaymentReference(orderId, clean, path)
      setSent(true)
      onSent?.()
    } catch (error) {
      setProblem(error instanceof ProofRejected ? error.message : describePaymentError(error))
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="payment-step stack" aria-labelledby={`${referenceId}-heading`}>
      <h2 id={`${referenceId}-heading`}>Payment: {paymentLabel(method)}</h2>
      <p>
        <span className="payment-status" data-status={sent ? 'verifying' : status ?? 'unpaid'}>
          {sent ? 'Payment being checked' : label}
        </span>
        {' '}· {formatPrice(total)}
      </p>
      <p>{nextStepText((method as PaymentMethod) ?? 'cod', total, details)}</p>

      {digital && reference && !needsReference && !sent && (
        <p>Reference number sent: <strong>{reference}</strong></p>
      )}
      {sent && <p role="status">Thank you. We sent your reference number to the station, which will confirm your payment.</p>}

      {needsReference && (
        <form className="stack" onSubmit={event => void send(event)} noValidate>
          <div className="field">
            <label htmlFor={referenceId}>Payment reference number</label>
            <input
              id={referenceId}
              value={value}
              onChange={event => { setValue(event.target.value); setFieldProblem('') }}
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={40}
              aria-invalid={fieldProblem ? true : undefined}
              aria-describedby={fieldProblem ? `${referenceId}-error` : undefined}
            />
          </div>
          <div className="field">
            <label htmlFor={proofId}>Screenshot of your receipt (optional)</label>
            <input
              id={proofId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => { setFile(event.target.files?.[0] ?? null); setFieldProblem('') }}
              aria-invalid={fieldProblem && file ? true : undefined}
              aria-describedby={`${proofId}-hint`}
            />
            <p id={`${proofId}-hint`} className="muted-note">JPEG, PNG or WebP, up to 5 MB. Cover your balance and other account details first.</p>
          </div>
          {fieldProblem && <FieldError id={`${referenceId}-error`}>{fieldProblem}</FieldError>}
          {problem && <ErrorCard message={problem} />}
          <button type="submit" className="btn" disabled={sending || !online}>
            {sending ? 'Sending…' : online ? 'Send reference number' : 'Offline: reconnect to send'}
          </button>
        </form>
      )}
    </section>
  )
}
