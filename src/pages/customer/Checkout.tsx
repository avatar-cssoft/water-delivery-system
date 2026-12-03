import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getCart, clearCart, type CartItem } from '../../lib/cart'
import { formatPrice, unitPriceFor } from '../../lib/api/products'
import { customerLoginPath } from '../../lib/navigation'

import DropoffPicker from '../../components/DropoffPicker'
import PaymentStep from '../../components/PaymentStep'
import Stamp from '../../components/Stamp'
import { EmptyState, ErrorCard, FieldError, Skeleton } from '../../components/Feedback'
import { useOnlineStatus } from '../../components/useOnlineStatus'
import { useStation } from '../../components/useStation'
import { deliveryPoint, type Point } from '../../lib/deliveryMap'
import { describeCheckoutError } from '../../lib/checkoutErrors'
import { PIN_MISMATCH_KM, pinDistanceFromBarangay, pinOutsideBaguio } from '../../lib/geo'
import { withTimeout } from '../../lib/network'
import { PAYMENT_METHODS, nextStepText, type PaymentMethod } from '../../lib/payment'
import { computeQuote, minimumMessage } from '../../lib/pricing'
import {
  fetchPaymentDetails,
  hoursText,
  matchingBarangays,
  normalizeBarangay,
  openStatus,
  stationServes,
  type PaymentDetails,
} from '../../lib/stations'

type Address = {
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  delivery_instructions?: string | null

  id: string
  user_id: string
  recipient_name: string
  phone: string
  label: string | null
  address_line: string
  barangay: string
  city: string
  province: string
  postal_code: string | null
  is_default: boolean
  created_at: string
}

type Field = 'address' | 'barangay' | 'floors' | 'order'

function checkoutRequestStorageKey(userId: string): string {
  return `water_delivery_checkout_${userId}`
}

function requestFingerprint(cart: CartItem[], details: string[]): string {
  return JSON.stringify([
    cart.map(({ product, quantity }) => [product.id, quantity, unitPriceFor(product, quantity)])
      .sort(([a], [b]) => a - b),
    details,
  ])
}

// The request id lives in sessionStorage, so a reload in the middle of a submit reuses the
// same id and the server hands back the order it already made instead of a second one.
function checkoutRequestId(userId: string, fingerprint: string): string {
  const storageKey = checkoutRequestStorageKey(userId)
  try {
    const stored = window.sessionStorage.getItem(storageKey)
    if (stored) {
      const previous = JSON.parse(stored)
      if (previous.fingerprint === fingerprint && typeof previous.id === 'string') return previous.id
    }
  } catch {
    // An unreadable entry can be replaced before sending a request.
  }
  const id = window.crypto.randomUUID()
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, id }))
  } catch {
    // Without storage a reload gets a new id; the server still guards against double taps.
  }
  return id
}

function lastPaymentKey(userId: string): string {
  return `water_delivery_last_payment_${userId}`
}

// The method used on this device's last order, so a repeat order starts where the last one ended.
function rememberedPayment(userId: string): PaymentMethod | null {
  try {
    const stored = window.localStorage.getItem(lastPaymentKey(userId))
    return PAYMENT_METHODS.some(method => method.id === stored) ? stored as PaymentMethod : null
  } catch {
    return null
  }
}

function rememberPayment(userId: string, method: PaymentMethod) {
  try {
    window.localStorage.setItem(lastPaymentKey(userId), method)
  } catch {
    // Remembering is a convenience; the order is already placed.
  }
}

function forgetCheckoutRequest(userId: string) {
  try {
    window.sessionStorage.removeItem(checkoutRequestStorageKey(userId))
  } catch {
    // Nothing to clear.
  }
}

export default function Checkout() {
  const station = useStation()
  const online = useOnlineStatus()
  const [authState, setAuthState] = useState<null | 'guest' | 'error' | { userId: string }>(null)
  const [authAttempt, setAuthAttempt] = useState(0)
  const [addressProblem, setAddressProblem] = useState('')
  const [pointNeedsReview, setPointNeedsReview] = useState(false)
  const [problems, setProblems] = useState<Partial<Record<Field, string>>>({})
  const deliveryEdited = useRef(false)
  const paymentTouched = useRef(false)
  const [editingAddress, setEditingAddress] = useState(false)
  const submitting = useRef(false)

  const confirmationHeading = useRef<HTMLHeadingElement>(null)

  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [address, setAddress] = useState('')
  const [barangay, setBarangay] = useState('')
  const [landmark, setLandmark] = useState('')
  const [floors, setFloors] = useState('0')
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({})
  // The account holder's name, used as the recipient when no saved address is chosen.
  const [profileName, setProfileName] = useState('')
  const [point, setPoint] = useState<Point | null>(null)
  const [instructions, setInstructions] = useState('')
  const [placedOrder, setPlacedOrder] = useState<{
    id: number
    reference: string
    total: number
    method: PaymentMethod
    status: string
  } | null>(null)
  const [loadingAddresses, setLoadingAddresses] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [stockProductId, setStockProductId] = useState<number | null>(null)

  const [copyState, setCopyState] =
    useState<'idle' | 'copied' | 'error'>('idle')

  const cart = getCart()
  const floorCount = Math.min(Math.max(Math.floor(Number(floors)) || 0, 0), 30)
  const quote = computeQuote(station, cart, barangay, floorCount)
  const minimumNotice = minimumMessage(quote)
  const status = openStatus(station)
  const zoneCount = station.zones?.length ?? 0
  const serves = !barangay.trim() || stationServes(station, barangay)
  const suggestions = useMemo(() => matchingBarangays(station, barangay).slice(0, 8), [station, barangay])

  const selectedSaved = addresses.find(item => item.id === selectedAddressId)
  // A chosen saved address shows as a summary; its fields open on demand or when something is wrong.
  const showFields = !selectedSaved || editingAddress

  const pointOutside = point ? pinOutsideBaguio(point) : false
  const pinDistance = point && barangay.trim() ? pinDistanceFromBarangay(station, barangay, point) : null
  const pinMismatch = pinDistance !== null && pinDistance > PIN_MISMATCH_KM

  // Format a saved address.
  function formatAddress(savedAddress: Address) {
    return [
      savedAddress.address_line,
      savedAddress.barangay,
      savedAddress.city,
      savedAddress.province,
      savedAddress.postal_code
    ]
      .filter(Boolean)
      .join(', ')
  }

  // Load saved addresses and profile address.
  useEffect(() => {
    let cancelled = false

    async function loadAddresses() {
      try {
        const {
          data: { user },
          error: userError
        } = await withTimeout(supabase.auth.getUser())

        if (cancelled) return
        if (userError && userError.name !== 'AuthSessionMissingError' && userError.code !== 'session_not_found') {
          setAuthState('error')
          return
        }
        if (!user) {
          setAuthState('guest')
          return
        }
        setAuthState({ userId: user.id })
        const lastPayment = rememberedPayment(user.id)
        if (lastPayment && !paymentTouched.current) setPayment(lastPayment)
        void fetchPaymentDetails().then(details => {
          if (!cancelled) setPaymentDetails(details)
        })

        // Load addresses from the addresses table.
        const { data, error: addressError } = await withTimeout(supabase
          .from('addresses')
          .select('*')
          .eq('user_id', user.id))

        if (cancelled) return

        if (addressError) {
          throw addressError
        }

        const savedAddresses = ((data || []) as Address[]).sort(
          (a, b) => {
            if (a.is_default !== b.is_default) {
              return Number(b.is_default) - Number(a.is_default)
            }

            return (
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
            )
          }
        )

        setAddresses(savedAddresses)

        // Prefer the default saved address.
        const defaultAddress =
          savedAddresses.find(item => item.is_default) ||
          savedAddresses[0]

        if (defaultAddress && !deliveryEdited.current) {
          setSelectedAddressId(defaultAddress.id)
          setPoint(deliveryPoint(defaultAddress))
          setInstructions(defaultAddress.delivery_instructions ?? '')
          setBarangay(defaultAddress.barangay ?? '')
          setAddress(current =>
            current || formatAddress(defaultAddress)
          )
        } else if (!defaultAddress) {
          // No saved addresses: use the old profile address as fallback.
          const { data: profile } = await withTimeout(supabase
            .from('profiles')
            .select('address, first_name, last_name')
            .eq('id', user.id)
            .single())

          if (cancelled) return

          const profileData = profile as {
            address: string | null
            first_name?: string | null
            last_name?: string | null
          } | null
          const savedProfileAddress = profileData?.address
          setProfileName([profileData?.first_name, profileData?.last_name].filter(Boolean).join(' '))

          if (savedProfileAddress && !deliveryEdited.current) {
            setAddress(current => current || savedProfileAddress)
          }
        }
      } catch {
        if (!cancelled) {
          setAuthState(current => current ?? 'error')
          setAddressProblem('We couldn’t load your saved addresses. You can enter your delivery address below.')
        }
      } finally {
        if (!cancelled) {
          setLoadingAddresses(false)
        }
      }
    }

    void loadAddresses()

    return () => {
      cancelled = true
    }
  }, [authAttempt])

  useEffect(() => {
    if (placedOrder) confirmationHeading.current?.focus()
  }, [placedOrder])

  // Reset copy button.
  useEffect(() => {
    if (copyState !== 'copied') return

    const reset = window.setTimeout(() => {
      setCopyState('idle')
    }, 1400)

    return () => window.clearTimeout(reset)
  }, [copyState])

  // Select a saved address.
  function handleAddressSelection(id: string) {
    deliveryEdited.current = true
    setSelectedAddressId(id)
    setEditingAddress(false)
    setAddressProblem('')
    setProblems({})
    setPointNeedsReview(false)

    const selectedAddress = addresses.find(item => item.id === id)
    setPoint(deliveryPoint(selectedAddress))

    if (selectedAddress) {
      setInstructions(selectedAddress.delivery_instructions ?? '')
      setAddress(formatAddress(selectedAddress))
      setBarangay(selectedAddress.barangay ?? '')
    }
  }

  function focusField(field: Field) {
    const ids: Record<Field, string> = {
      address: 'delivery-address', barangay: 'delivery-barangay', floors: 'delivery-floors', order: 'checkout-error',
    }
    window.setTimeout(() => document.getElementById(ids[field])?.focus(), 0)
  }

  /** The first thing wrong with the form, which also gets the focus. */
  function firstProblem(): { field: Field; message: string } | null {
    if (!address.trim()) return { field: 'address', message: 'Enter a delivery address.' }
    if (pointNeedsReview) {
      return { field: 'address', message: 'Confirm the pin for this address or remove it before placing your order.' }
    }
    if (!barangay.trim()) return { field: 'barangay', message: 'Choose your barangay so we can check delivery.' }
    if (!stationServes(station, barangay)) {
      return {
        field: 'barangay',
        message: `${station.name} doesn’t deliver to ${barangay.trim()} yet. Check the spelling, or choose another station.`,
      }
    }
    if (!Number.isInteger(Number(floors)) || Number(floors) < 0 || Number(floors) > 30) {
      return { field: 'floors', message: 'Enter how many floors up the delivery is, from 0 to 30.' }
    }
    return null
  }

  async function placeOrder() {
    if (typeof authState !== 'object' || authState === null || submitting.current || cart.length === 0) return
    const found = firstProblem()
    setError('')
    setStockProductId(null)
    if (found) {
      // The field with the problem has to be on screen to be fixed.
      setEditingAddress(true)
      setProblems({ [found.field]: found.message })
      if (found.field === 'address') setAddressProblem(found.message)
      focusField(found.field)
      return
    }
    setProblems({})
    setAddressProblem('')
    if (!online) {
      setError('You’re offline. Reconnect to place your order. Your cart is saved.')
      return
    }
    if (status && !status.open) {
      setError(`The station isn’t taking orders right now. ${status.label}.`)
      focusField('order')
      return
    }
    if (minimumNotice) {
      setError(minimumNotice)
      focusField('order')
      return
    }

    submitting.current = true
    setLoading(true)
    try {
      const details = [
        address.trim(), barangay.trim(), landmark.trim(), String(floorCount), payment,
        String(point?.latitude ?? ''), String(point?.longitude ?? ''),
      ]
      const fingerprint = requestFingerprint(cart, details)
      const requestId = checkoutRequestId(authState.userId, fingerprint)
      const { data: order, error: orderError } = await withTimeout(supabase.rpc('place_customer_order', {
        request_id: requestId,
        address: address.trim(),
        latitude: point?.latitude ?? null,
        longitude: point?.longitude ?? null,
        instructions: instructions.trim() || null,
        recipient: (addresses.find(item => item.id === selectedAddressId)?.recipient_name ?? profileName).trim() || null,
        delivery_barangay: barangay.trim(),
        delivery_landmark: landmark.trim() || null,
        delivery_floors: floorCount,
        payment_choice: payment,
        // The server recomputes this and rejects the order if its total is different.
        expected_total: quote.total,
        items: cart.map(({ product, quantity }) => ({
          product_id: product.id, quantity, price: unitPriceFor(product, quantity),
        })),
      }))

      if (orderError) {
        const failure = describeCheckoutError(orderError, cart.map(({ product }) => product))
        if (failure.kind === 'login') {
          setAuthState('guest')
          return
        }
        if (failure.kind === 'zone') {
          setEditingAddress(true)
          setProblems({ barangay: failure.message })
        }
        setStockProductId(failure.productId ?? null)
        setError(failure.message)
        focusField(failure.kind === 'zone' ? 'barangay' : 'order')
        return
      }
      if (!order?.order_reference) {
        setError(describeCheckoutError(null).message)
        return
      }

      // Keep a cart the customer changed in another tab while the order was going through.
      if (requestFingerprint(getCart(), details) === fingerprint) {
        clearCart()
        forgetCheckoutRequest(authState.userId)
      }
      rememberPayment(authState.userId, payment)
      setPlacedOrder({
        id: order.id,
        reference: order.order_reference,
        total: Number(order.total ?? quote.total),
        method: (order.payment_method as PaymentMethod | undefined) ?? payment,
        status: order.payment_status ?? (payment === 'cod' ? 'unpaid' : 'awaiting_payment'),
      })
    } catch (caught) {
      setError(describeCheckoutError(caught).message)
    } finally {
      submitting.current = false
      setLoading(false)
    }
  }

  // Copy order reference.
  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference)
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const copyMessage =
    copyState === 'copied'
      ? 'Reference number copied.'
      : copyState === 'error'
        ? 'Unable to copy the reference number. Please copy it manually.'
        : ''

  if (placedOrder && typeof authState === 'object' && authState) {
    return (
      <main className="page page-narrow checkout">
        <div className="card confirmation">
          <Stamp state="active" size={112} land />
          <h1 ref={confirmationHeading} tabIndex={-1}>Order placed</h1>
          <p className="confirmation-next">
            {placedOrder.method === 'cod'
              ? 'The station has your order. Track it to see when the rider is on the way.'
              : 'The station has your order. Send your payment reference below so it can confirm payment, then track the order here.'}
          </p>
          <label htmlFor="placed-order-reference">Order reference number</label>
          <div className="checkout-reference-row">
            <input
              id="placed-order-reference"
              type="text"
              value={placedOrder.reference}
              readOnly
            />
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => void copyReference(placedOrder.reference)}
              disabled={copyState === 'copied'}
              aria-label={copyState === 'copied' ? 'Copied' : 'Copy order reference'}
            >
              {copyState === 'copied' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p
            className={copyState === 'error' ? 'checkout-copy-error' : 'sr-only'}
            role="status"
          >
            {copyMessage}
          </p>
          <PaymentStep
            orderId={placedOrder.id}
            userId={authState.userId}
            method={placedOrder.method}
            status={placedOrder.status}
            total={placedOrder.total}
            details={paymentDetails}
          />
          <div className="actions">
            <Link
              className={placedOrder.method === 'cod' ? 'btn' : 'btn btn-secondary'}
              to={`/orders/${placedOrder.id}/track`}
            >
              Track this order
            </Link>
            <div className="confirmation-more">
              <Link className="btn-text" to="/stations">Back to stations</Link>
              {station.phone && <a className="btn-text" href={`tel:${station.phone}`}>Call the station</a>}
            </div>
          </div>
        </div>
      </main>
    )
  }

  const submitLabel = loading
    ? 'Placing order...'
    : !online
      ? 'Offline: reconnect to order'
      : `Place order · ${formatPrice(quote.total)}`

  return (
    <main className="page page-column checkout">
      <header className="page-heading">
        <h1>Checkout</h1>
        <Link className="btn-text" to="/cart">Back to cart</Link>
      </header>

      {cart.length === 0 ? (
        <EmptyState message="Your cart is empty">
          <Link className="btn" to="/stations">Browse stations</Link>
        </EmptyState>
      ) : authState === null ? (
        <Skeleton label="Checking your account…" />
      ) : authState === 'guest' ? (
        <EmptyState message="Log in to enter your delivery details and place your order. Your cart is saved.">
          <Link className="btn" to={customerLoginPath('/checkout')}>Log in to check out</Link>
        </EmptyState>
      ) : authState === 'error' ? (
        <ErrorCard
          message="We couldn’t check your account. Check your connection and try again."
          onRetry={() => {
            setAuthState(null)
            setLoadingAddresses(true)
            setAuthAttempt(attempt => attempt + 1)
          }}
        />
      ) : (
        <form className="stack" noValidate onSubmit={event => {
          event.preventDefault()
          void placeOrder()
        }}>
          {zoneCount > 0 && (
            <div className={serves ? 'notice' : 'notice notice-attention'}>
              <p role={serves ? undefined : 'alert'}>
                {serves
                  ? `${station.name} delivers to ${zoneCount} barangays${hoursText(station) ? ` · ${hoursText(station)}` : ''}.`
                  : `${station.name} delivers to ${zoneCount} barangays. ${barangay.trim()} isn’t one yet.`}
              </p>
            </div>
          )}
          {status && !status.open && (
            <div className="notice notice-attention"><p role="status">{status.label}. The station can only take orders during its hours.</p></div>
          )}

          <section className="card" aria-labelledby="checkout-address-heading">
            <div className="card-section">
              <h2 id="checkout-address-heading" className="section-heading">
                <span className="section-number" aria-hidden="true">1</span>
                Delivery address
              </h2>

              {addresses.length > 0 && (
                <fieldset>
                  <legend>Choose a saved address</legend>
                  <div className="choice-list">
                    {addresses.map(savedAddress => (
                      <label key={savedAddress.id} className="choice-card">
                        <input
                          type="radio"
                          name="saved-address"
                          value={savedAddress.id}
                          checked={selectedAddressId === savedAddress.id}
                          onChange={() => handleAddressSelection(savedAddress.id)}
                        />
                        <span>
                          <strong>
                            {savedAddress.label || 'Saved address'}
                            {savedAddress.is_default ? ' (Default)' : ''}
                          </strong>
                          <small>{savedAddress.recipient_name}</small>
                          <small>{formatAddress(savedAddress)}</small>
                        </span>
                      </label>
                    ))}
                    <label className="choice-card">
                      <input
                        type="radio"
                        name="saved-address"
                        value=""
                        checked={selectedAddressId === ''}
                        onChange={() => handleAddressSelection('')}
                      />
                      <span><strong>Enter an address</strong></span>
                    </label>
                  </div>
                </fieldset>
              )}

              {loadingAddresses && <Skeleton label="Loading saved addresses..." rows={1} />}

              {selectedSaved && !editingAddress && (
                <div className="address-summary">
                  <p>
                    <strong>{selectedSaved.label || 'Saved address'}</strong>
                    {barangay.trim() && <> · {barangay.trim()}</>}
                    {landmark.trim() && <> · {landmark.trim()}</>}
                  </p>
                  {instructions.trim() && <p className="muted-note">{instructions.trim()}</p>}
                  <p className="muted-note">{point ? 'Drop-off pin set.' : 'No drop-off pin.'}</p>
                  <button
                    type="button"
                    className="btn-text justify-self-start"
                    aria-expanded="false"
                    aria-controls="checkout-address-fields"
                    onClick={() => setEditingAddress(true)}
                  >
                    Edit this address
                  </button>
                </div>
              )}
              {showFields && (
                <div id="checkout-address-fields" className="stack">
              <div className="field">
                <label htmlFor="delivery-address">Delivery address</label>
                <textarea
                  id="delivery-address"
                  value={address}
                  onChange={event => {
                    deliveryEdited.current = true
                    setAddress(event.target.value)
                    setSelectedAddressId('')
                    setAddressProblem('')
                    setProblems({})
                    setPointNeedsReview(point !== null)
                  }}
                  placeholder="House number, street, barangay, city"
                  autoComplete="street-address"
                  required
                  aria-invalid={addressProblem ? true : undefined}
                  aria-describedby={addressProblem ? 'checkout-address-problem' : undefined}
                  rows={3}
                />
                {addressProblem && <FieldError id="checkout-address-problem">{addressProblem}</FieldError>}
              </div>
              <div className="field">
                <label htmlFor="delivery-barangay">Barangay</label>
                <input
                  id="delivery-barangay"
                  list="delivery-barangay-options"
                  value={barangay}
                  maxLength={100}
                  autoComplete="address-level3"
                  placeholder="Start typing, for example Irisan"
                  aria-invalid={problems.barangay || !serves ? true : undefined}
                  aria-describedby={problems.barangay ? 'delivery-barangay-problem' : suggestions.length > 0 ? 'delivery-barangay-hint' : undefined}
                  onChange={event => {
                    deliveryEdited.current = true
                    setBarangay(event.target.value)
                    setProblems({})
                  }}
                />
                <datalist id="delivery-barangay-options">
                  {(station.zones ?? []).map(zone => <option key={zone.barangay} value={zone.barangay} />)}
                </datalist>
                {suggestions.length > 0 && !problems.barangay && normalizeBarangay(barangay) !== normalizeBarangay(suggestions[0]) && (
                  <p id="delivery-barangay-hint" className="muted-note">Did you mean {suggestions.slice(0, 3).join(', ')}?</p>
                )}
                {problems.barangay && <FieldError id="delivery-barangay-problem">{problems.barangay}</FieldError>}
              </div>
              <div className="field">
                <label htmlFor="delivery-landmark">Landmark (optional)</label>
                <input
                  id="delivery-landmark"
                  value={landmark}
                  maxLength={200}
                  autoComplete="off"
                  placeholder="For example across the chapel, blue gate"
                  onChange={event => { deliveryEdited.current = true; setLandmark(event.target.value) }}
                />
              </div>
              <div className="field">
                <label htmlFor="checkout-delivery-instructions">Delivery instructions (optional)</label>
                <input
                  id="checkout-delivery-instructions"
                  value={instructions}
                  maxLength={500}
                  onChange={event => {
                    deliveryEdited.current = true
                    setInstructions(event.target.value)
                  }}
                />
              </div>
                </div>
              )}
              <div className="field">
                <label htmlFor="delivery-floors">Floors up from the ground</label>
                <input
                  id="delivery-floors"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="30"
                  step="1"
                  value={floors}
                  aria-invalid={problems.floors ? true : undefined}
                  aria-describedby={problems.floors ? 'delivery-floors-problem' : 'delivery-floors-hint'}
                  onChange={event => { setFloors(event.target.value); setProblems({}) }}
                />
                <p id="delivery-floors-hint" className="muted-note">Use 0 for ground level or if there’s a lift. Stairs can add a fee.</p>
                {problems.floors && <FieldError id="delivery-floors-problem">{problems.floors}</FieldError>}
              </div>
              {pointNeedsReview && <div className="notice notice-attention"><p>Check that the drop-off pin still matches your edited address.</p></div>}
              {showFields && <DropoffPicker key={selectedAddressId} point={point} onChange={value => {
                deliveryEdited.current = true
                setPoint(value)
                setPointNeedsReview(false)
                setAddressProblem('')
              }} />}
              {pointOutside && (
                <div className="notice notice-attention">
                  <p role="status">Your pin is outside Baguio City. Move it if that’s a mistake. We’ll use your written address either way.</p>
                </div>
              )}
              {pinMismatch && pinDistance !== null && (
                <div className="notice notice-attention">
                  <p role="status">Your pin is about {pinDistance.toFixed(1)} km from {barangay.trim()}. Which is right? Check the barangay and the pin before you order.</p>
                </div>
              )}
              <Link className="btn-text justify-self-start" to="/account/address-logbook">Manage saved addresses</Link>
            </div>
          </section>

          <section className="card" aria-labelledby="checkout-payment">
            <div className="card-section">
              <h2 id="checkout-payment" className="section-heading">
                <span className="section-number" aria-hidden="true">2</span>
                Payment
              </h2>
              <fieldset>
                <legend>How will you pay?</legend>
                <div className="choice-list">
                  {PAYMENT_METHODS.map(method => (
                    <label key={method.id} className="choice-card">
                      <input
                        type="radio"
                        name="payment-method"
                        value={method.id}
                        checked={payment === method.id}
                        onChange={() => { paymentTouched.current = true; setPayment(method.id) }}
                      />
                      <span>
                        <strong>{method.label}</strong>
                        <small>{method.summary}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="payment-next" role="status">{nextStepText(payment, quote.total, paymentDetails)}</p>
            </div>
          </section>

          <section className="card" aria-labelledby="checkout-summary">
            <div className="card-section">
              <h2 id="checkout-summary" className="section-heading">
                <span className="section-number" aria-hidden="true">3</span>
                Order summary
              </h2>
              <dl className="totals">
                {cart.map(item => (
                  <div key={item.product.id}>
                    <dt>{item.product.name} × {item.quantity}</dt>
                    <dd>{formatPrice(unitPriceFor(item.product, item.quantity) * item.quantity)}</dd>
                  </div>
                ))}
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(quote.subtotal)}</dd>
                </div>
                {quote.reasons.map(reason => (
                  <div key={reason.label}>
                    <dt>{reason.label}</dt>
                    <dd>{reason.amount > 0 ? formatPrice(reason.amount) : formatPrice(0)}</dd>
                  </div>
                ))}
                <div>
                  <dt>Delivery fee</dt>
                  <dd>{formatPrice(quote.deliveryFee)}</dd>
                </div>
                <div className="grand-total">
                  <dt>Total</dt>
                  <dd>{formatPrice(quote.total)}</dd>
                </div>
              </dl>
              {minimumNotice && <div className="notice notice-attention"><p role="status">{minimumNotice}</p></div>}
              <p className="muted-note">
                By ordering you agree we use your details to deliver your order.
                {' '}<Link to="/privacy">Read the privacy notice</Link>.
              </p>
            </div>
          </section>

          <div className="sticky-bar stack">
            {error && (
              <div id="checkout-error" tabIndex={-1}>
                <ErrorCard message={error} />
                {stockProductId !== null && <Link className="btn btn-secondary" to="/cart">Review your cart</Link>}
              </div>
            )}
            <button type="submit" className="btn btn-block checkout-submit" disabled={loading || !online}>
              {submitLabel}
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
