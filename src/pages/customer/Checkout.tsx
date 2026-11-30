
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getCart, clearCart, type CartItem } from '../../lib/cart'
import { formatPrice } from '../../lib/api/products'
import { customerLoginPath } from '../../lib/navigation'

import DropoffPicker from '../../components/DropoffPicker'
import Stamp from '../../components/Stamp'
import { EmptyState, ErrorCard, FieldError, Skeleton } from '../../components/Feedback'
import { deliveryPoint, type Point } from '../../lib/deliveryMap'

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

function checkoutRequestStorageKey(userId: string): string {
  return `water_delivery_checkout_${userId}`
}

function cartFingerprint(cart: CartItem[]): string {
  return JSON.stringify(cart
    .map(({ product, quantity }) => [product.id, quantity, product.price])
    .sort(([a], [b]) => a - b))
}

function checkoutRequestId(userId: string, fingerprint: string): string {
  const storageKey = checkoutRequestStorageKey(userId)
  const stored = window.localStorage.getItem(storageKey)
  if (stored) {
    try {
      const previous = JSON.parse(stored)
      if (previous.fingerprint === fingerprint && typeof previous.id === 'string') return previous.id
    } catch {
      // An unreadable entry can be replaced before sending a request.
    }
  }
  const id = window.crypto.randomUUID()
  window.localStorage.setItem(storageKey, JSON.stringify({ fingerprint, id }))
  return id
}

export default function Checkout() {
  const [authState, setAuthState] = useState<null | 'guest' | 'error' | { userId: string }>(null)
  const [authAttempt, setAuthAttempt] = useState(0)
  const [addressProblem, setAddressProblem] = useState('')
  const [pointNeedsReview, setPointNeedsReview] = useState(false)
  const deliveryEdited = useRef(false)
  const submitting = useRef(false)

  const confirmationHeading = useRef<HTMLHeadingElement>(null)

  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [address, setAddress] = useState('')
  // The account holder's name, used as the recipient when no saved address is chosen.
  const [profileName, setProfileName] = useState('')
  const [point, setPoint] = useState<Point | null>(null)
  const [instructions, setInstructions] = useState('')
  const [placedOrder, setPlacedOrder] = useState<{ id: number; reference: string } | null>(null)
  const [loadingAddresses, setLoadingAddresses] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [copyState, setCopyState] =
    useState<'idle' | 'copied' | 'error'>('idle')

  const cart = getCart()

  const total = cart.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  )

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
        } = await supabase.auth.getUser()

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

        // Load addresses from the addresses table.
        const { data, error: addressError } = await supabase
          .from('addresses')
          .select('*')
          .eq('user_id', user.id)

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
          setAddress(current =>
            current || formatAddress(defaultAddress)
          )
        } else if (!defaultAddress) {
          // No saved addresses: use the old profile address as fallback.
          const { data: profile } = await supabase
            .from('profiles')
            .select('address, first_name, last_name')
            .eq('id', user.id)
            .single()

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
    setAddressProblem('')
    setPointNeedsReview(false)

    const selectedAddress = addresses.find(item => item.id === id)
    setPoint(deliveryPoint(selectedAddress))

    if (selectedAddress) {
      setInstructions(selectedAddress.delivery_instructions ?? '')
      setAddress(formatAddress(selectedAddress))
    }
  }

  async function placeOrder() {
    if (typeof authState !== 'object' || authState === null || submitting.current || cart.length === 0) return
    if (!address.trim() || pointNeedsReview) {
      setAddressProblem(pointNeedsReview
        ? 'Confirm the pin for this address or remove it before placing your order.'
        : 'Enter a delivery address.')
      return
    }

    submitting.current = true
    setLoading(true)
    setError('')
    try {
      const fingerprint = cartFingerprint(cart)
      const requestId = checkoutRequestId(authState.userId, fingerprint)
      const { data: order, error: orderError } = await supabase.rpc('place_customer_order', {
        request_id: requestId,
        address: address.trim(),
        latitude: point?.latitude ?? null,
        longitude: point?.longitude ?? null,
        instructions: instructions.trim() || null,
        recipient: (addresses.find(item => item.id === selectedAddressId)?.recipient_name ?? profileName).trim() || null,
        items: cart.map(({ product, quantity }) => ({
          product_id: product.id, quantity, price: product.price,
        })),
      })

      if (orderError?.message === 'CHECKOUT_LOGIN' || ['PGRST301', 'PGRST303'].includes(orderError?.code ?? '')) {
        setAuthState('guest')
        return
      }
      if (orderError?.message === 'CHECKOUT_STOCK' || orderError?.message === 'CHECKOUT_PRICE') {
        setError('Availability or pricing changed. Review your cart and adjust your order before trying again.')
        return
      }
      if (orderError || !order?.order_reference) {
        setError('We couldn’t confirm your order. Try placing it again to check whether it went through.')
        return
      }

      if (cartFingerprint(getCart()) === fingerprint) {
        clearCart()
        window.localStorage.removeItem(checkoutRequestStorageKey(authState.userId))
      }
      setPlacedOrder({ id: order.id, reference: order.order_reference })
    } catch {
      setError('We couldn’t confirm your order. Try placing it again to check whether it went through.')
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

  if (placedOrder) {
    return (
      <main className="page page-narrow checkout">
        <div className="card confirmation">
          <Stamp state="active" size={112} land />
          <h1 ref={confirmationHeading} tabIndex={-1}>Order placed</h1>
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
          <div className="actions">
            <Link className="btn" to={`/orders/${placedOrder.id}/track`}>Track this order</Link>
            <Link className="btn btn-secondary" to="/stations">Back to stations</Link>
          </div>
        </div>
      </main>
    )
  }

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
        <form className="stack" onSubmit={event => {
          event.preventDefault()
          void placeOrder()
        }}>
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

              <div className="field">
                <label htmlFor="delivery-address">Delivery Address</label>
                <textarea
                  id="delivery-address"
                  value={address}
                  onChange={event => {
                    deliveryEdited.current = true
                    setAddress(event.target.value)
                    setSelectedAddressId('')
                    setAddressProblem('')
                    setPointNeedsReview(point !== null)
                  }}
                  placeholder="House number, street, barangay, city"
                  required
                  aria-describedby={addressProblem ? 'checkout-address-problem' : undefined}
                  rows={3}
                />
                {addressProblem && <FieldError id="checkout-address-problem">{addressProblem}</FieldError>}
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
              {pointNeedsReview && <div className="notice notice-attention"><p>Check that the drop-off pin still matches your edited address.</p></div>}
              <DropoffPicker key={selectedAddressId} point={point} onChange={value => {
                deliveryEdited.current = true
                setPoint(value)
                setPointNeedsReview(false)
                setAddressProblem('')
              }} />
              <Link className="btn-text justify-self-start" to="/account/address-logbook">Manage saved addresses</Link>
            </div>
          </section>

          <section className="card" aria-labelledby="checkout-summary">
            <div className="card-section">
              <h2 id="checkout-summary" className="section-heading">
                <span className="section-number" aria-hidden="true">2</span>
                Order summary
              </h2>
              <dl className="totals">
                {cart.map(item => (
                  <div key={item.product.id}>
                    <dt>{item.product.name} × {item.quantity}</dt>
                    <dd>{formatPrice(item.product.price * item.quantity)}</dd>
                  </div>
                ))}
                <div className="grand-total">
                  <dt>Total</dt>
                  <dd>{formatPrice(total)}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="card" aria-labelledby="checkout-place">
            <div className="card-section">
              <h2 id="checkout-place" className="section-heading">
                <span className="section-number" aria-hidden="true">3</span>
                Place order
              </h2>
              <p>Check your address and items, then place your order.</p>
            </div>
          </section>

          <div className="sticky-bar stack">
            {error && <ErrorCard message={error} />}
            <button type="submit" className="btn btn-block checkout-submit" disabled={loading}>
              {loading ? 'Placing Order...' : `Place order · ${formatPrice(total)}`}
            </button>
          </div>
        </form>
      )}
    </main>
  )
}
