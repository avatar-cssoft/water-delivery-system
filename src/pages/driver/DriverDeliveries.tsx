import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { isMissingFunction } from '../../lib/supabaseErrors'

import DeliveryMap from '../../components/DeliveryMap'
import { deliveryPoint, directionsUrl } from '../../lib/deliveryMap'
import RiderTracking from '../../components/RiderTracking'
import { firstName } from '../../lib/orders'
import { primaryStation } from '../../lib/stations'
import Stamp, { type StampState } from '../../components/Stamp'
import { Skeleton } from '../../components/Feedback'

type Delivery = {
  id: number
  order_id: number
  status: string
  created_at: string | null
}

type Order = {
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  delivery_instructions?: string | null

  id: number
  order_reference: string | null
  // Not returned by get_rider_orders; nothing on this page needs it.
  user_id?: string
  recipient_name?: string | null
  customer_name?: string
  order_date: string | null
  status: string
  total_amount: number
  delivery_address: string
  cancellation_reason?: string | null
  requested_delivery_window_start?: string | null
  requested_delivery_window_end?: string | null
  landmark?: string | null
  barangay?: string | null
  floors?: number | null
  empties_to_collect?: number | null
  payment_method?: string | null
  payment_status?: string | null
}

type AssignedOrder = {
  delivery: Delivery
  order: Order | undefined
}

type PageState = 'loading' | 'ready' | 'login' | 'error'

// The station's own line, never a rider's or customer's personal number.
const STATION_PHONE = primaryStation.phone

function formatStatus(status: string) {
  return status.replaceAll('_', ' ').toUpperCase()
}

function isClosedOrder(status: string | undefined) {
  return ['delivered', 'cancelled', 'canceled'].includes(status?.toLowerCase() ?? '')
}

function statusStamp(status: string | undefined): StampState | null {
  switch (status?.toLowerCase()) {
    case 'out_for_delivery': return 'active'
    case 'delivered': return 'delivered'
    case 'cancelled':
    case 'canceled': return 'cancelled'
    default: return null
  }
}

function formatRequestedWindow(value: string | null | undefined) {
  if (!value) return null

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function getTimestamp(value: string | null | undefined) {
  if (!value) return Number.POSITIVE_INFINITY

  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp
}

function getBarangay(deliveryAddress: string | undefined) {
  return deliveryAddress?.split(',')[1]?.trim() || 'Barangay not specified'
}

function compareAssignedOrders(first: AssignedOrder, second: AssignedOrder) {
  const barangayOrder = getBarangay(first.order?.delivery_address).localeCompare(
    getBarangay(second.order?.delivery_address),
    undefined,
    { sensitivity: 'base' },
  )

  if (barangayOrder !== 0) return barangayOrder

  const firstWindowStart = getTimestamp(
    first.order?.requested_delivery_window_start,
  )
  const secondWindowStart = getTimestamp(
    second.order?.requested_delivery_window_start,
  )

  if (firstWindowStart !== secondWindowStart) {
    return firstWindowStart - secondWindowStart
  }

  const firstOrderDate = getTimestamp(first.order?.order_date)
  const secondOrderDate = getTimestamp(second.order?.order_date)

  if (firstOrderDate !== secondOrderDate) {
    return firstOrderDate - secondOrderDate
  }

  return (
    getTimestamp(first.delivery.created_at) -
    getTimestamp(second.delivery.created_at)
  )
}

export default function DriverDeliveries() {
  const [assignedOrders, setAssignedOrders] = useState<AssignedOrder[]>([])
  const [cancellationDrafts, setCancellationDrafts] = useState<Record<number, boolean>>({})
  const [pageState, setPageState] = useState<PageState>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadAssignedOrders() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError
        if (!user) {
          if (!cancelled) setPageState('login')
          return
        }

        const { data: deliveryData, error: deliveriesError } = await supabase
          .from('deliveries')
          .select('id, order_id, status, created_at')
          .eq('employee_id', user.id)
          .order('created_at', { ascending: false })

        if (deliveriesError) throw deliveriesError

        const deliveries = (deliveryData ?? []) as Delivery[]
        let orders: Order[] = []

        if (deliveries.length > 0) {
          // get_rider_orders returns only the columns this page renders, with the
          // customer reduced to a first name.
          const { data: riderOrders, error: riderOrdersError } =
            await supabase.rpc('get_rider_orders')

          if (!riderOrdersError) {
            orders = (riderOrders ?? []) as Order[]
          } else if (isMissingFunction(riderOrdersError)) {
            // TODO: remove this fallback once migration 20261203130000 is applied
            // everywhere. It reads full order rows (user_id, payment fields).
            const { data: orderData, error: ordersError } = await supabase
              .from('orders')
              .select('*')
              .in(
                'id',
                deliveries.map((delivery) => delivery.order_id),
              )

            if (ordersError) throw ordersError
            orders = (orderData ?? []) as Order[]
          } else {
            throw riderOrdersError
          }
        }

        if (!cancelled) {
          const ordersById = new Map(orders.map((order) => [order.id, order]))
          setAssignedOrders(
            deliveries.map((delivery) => {
              const order = ordersById.get(delivery.order_id)
              return {
                delivery,
                order: order
                  ? {
                      ...order,
                      // Riders see a first name only, never a surname or a personal number.
                      customer_name:
                        order.customer_name ?? firstName(order.recipient_name),
                    }
                  : undefined,
              }
            }),
          )
          setPageState('ready')
        }
      } catch (caught) {
        if (!cancelled) {
          console.error('Could not load assigned orders', caught)
          setPageState('error')
        }
      }
    }

    void loadAssignedOrders()
    const timer = window.setInterval(() => { void loadAssignedOrders() }, 15000)
    return () => {
      window.clearInterval(timer)
      cancelled = true
    }
  }, [attempt])

  const inProgressCount = assignedOrders.filter(({ delivery }) =>
    ['in_progress', 'out_for_delivery'].includes(delivery.status.toLowerCase()),
  ).length
  const completedCount = assignedOrders.filter(({ delivery }) =>
    ['completed', 'delivered'].includes(delivery.status.toLowerCase()),
  ).length
  const sortedAssignedOrders = [...assignedOrders].sort(compareAssignedOrders)

  return (
    <>
      <div className="driver-summary">
        <SummaryCard
          label="Assigned deliveries"
          value={pageState === 'ready' ? assignedOrders.length : '—'}
          description="Orders currently assigned to you"
        />
        <SummaryCard
          label="In progress"
          value={pageState === 'ready' ? inProgressCount : '—'}
          description="Deliveries on the way"
        />
        <SummaryCard
          label="Completed"
          value={pageState === 'ready' ? completedCount : '—'}
          description="Successfully delivered"
        />
      </div>

      <section className="card card-section driver-section" aria-labelledby="my-deliveries-heading">
        <h2 id="my-deliveries-heading">
          My deliveries
        </h2>
        <p className="driver-hint">
          Orders are grouped by barangay.
        </p>

        {pageState === 'loading' && (
          <Skeleton label="Loading your assigned orders..." rows={2} />
        )}
        {pageState === 'login' && (
          <div className="notice notice-attention">
            <p role="alert">Sign in to view your assigned orders.</p>
          </div>
        )}
        {pageState === 'error' && (
          <div className="notice notice-error">
            <p role="alert">We could not load your deliveries. Check your connection and try again.</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPageState('loading')
                setAttempt(count => count + 1)
              }}
            >
              Try again
            </button>
          </div>
        )}
        {pageState === 'ready' && assignedOrders.length === 0 && (
          <div className="driver-empty">
            <h3>No deliveries assigned yet</h3>
            <p>
              Orders assigned to you by an administrator will appear here.
            </p>
          </div>
        )}
        {pageState === 'ready' && assignedOrders.length > 0 && (
          <div className="driver-orders">
            {sortedAssignedOrders.map(({ delivery, order }) => (
              <article key={delivery.id} className="card driver-order">
                <div className="driver-order-header">
                  <h3 className="driver-order-title">
                    {order?.order_reference
                      ? `Order #${order.order_reference}`
                      : 'Order reference unavailable'}
                  </h3>
                  <div className="driver-order-meta">
                    <strong className="driver-badge driver-total">
                        Total: {order
                          ? `₱${Number(order.total_amount).toFixed(2)}`
                          : 'Unavailable'}
                    </strong>
                    <span className="driver-badge driver-status" data-status={order?.status.toLowerCase() ?? 'unknown'}>
                      {statusStamp(order?.status) && <Stamp state={statusStamp(order?.status)!} size={20} />}
                      {order ? formatStatus(order.status) : 'Unavailable'}
                    </span>
                  </div>
                </div>
                {!isClosedOrder(order?.status) && <RiderTracking
                  id={delivery.id}
                  status={delivery.status}
                  cancelButton={!cancellationDrafts[delivery.id] &&
                    ['in_progress', 'out_for_delivery'].includes(delivery.status.toLowerCase()) &&
                    <button
                      type="button"
                      onClick={() => {
                        setCancellationDrafts(current => ({ ...current, [delivery.id]: true }))
                      }}
                      className="btn driver-cancel-button"
                    >
                      Cancel
                    </button>
                  }
                  onStatus={status => {
                    setAssignedOrders(current => current.map(item => item.delivery.id === delivery.id ? {
                      delivery: { ...item.delivery, status },
                      order: item.order ? { ...item.order, status } : undefined,
                    } : item))
                  }} />}
                {!isClosedOrder(order?.status) && <CancelDeliveryForm
                  deliveryId={delivery.id}
                  open={Boolean(cancellationDrafts[delivery.id])}
                  onOpenChange={(isOpen) => {
                    setCancellationDrafts(current => ({ ...current, [delivery.id]: isOpen }))
                  }}
                  onCancelled={(reason) => {
                    setAssignedOrders(current => current.map(item => item.delivery.id === delivery.id ? {
                      delivery: { ...item.delivery, status: 'cancelled' },
                      order: item.order ? {
                        ...item.order,
                        status: 'cancelled',
                        cancellation_reason: reason,
                      } : undefined,
                    } : item))
                  }}
                />}
                <dl className="driver-details">
                  <div className="driver-wide">
                    <dt>Delivery address</dt>
                    <dd>
                      {order?.delivery_address ?? 'Order details unavailable'}
                    </dd>
                  </div>
                  {order?.barangay && (
                    <div>
                      <dt>Barangay</dt>
                      <dd>{order.barangay}</dd>
                    </div>
                  )}
                  {order?.landmark && (
                    <div className="driver-wide">
                      <dt>Landmark</dt>
                      <dd><strong>{order.landmark}</strong></dd>
                    </div>
                  )}
                  {(order?.floors ?? 0) > 0 && (
                    <div>
                      <dt>Floors up</dt>
                      <dd>{order?.floors}</dd>
                    </div>
                  )}
                  {(order?.empties_to_collect ?? 0) > 0 && (
                    <div>
                      <dt>Empty jugs to collect</dt>
                      <dd>{order?.empties_to_collect}</dd>
                    </div>
                  )}
                  {order?.payment_method && (
                    <div>
                      <dt>Payment</dt>
                      <dd>
                        {order.payment_method === 'cod'
                          ? 'Collect cash on delivery'
                          : order.payment_status === 'paid' ? 'Already paid' : 'Not confirmed yet, ask the station'}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>Customer</dt>
                    <dd>
                      {order?.customer_name || 'Not available'}
                    </dd>
                  </div>
                  <div>
                    <dt>Call about this order</dt>
                    <dd>
                      {STATION_PHONE ? (
                        <a href={`tel:${STATION_PHONE}`}>Station: {STATION_PHONE}</a>
                      ) : 'Contact the station'}
                    </dd>
                  </div>
                  {!isClosedOrder(order?.status) && !cancellationDrafts[delivery.id] &&
                    (order?.requested_delivery_window_start || order?.requested_delivery_window_end) && (
                    <div className="driver-wide">
                      <dt>Requested delivery window</dt>
                      <dd>
                        <div className="driver-window">
                          <div>
                            <span className="driver-window-label">From</span>
                            {formatRequestedWindow(order.requested_delivery_window_start) ?? 'Not set'}
                          </div>
                          <div>
                            <span className="driver-window-label">To</span>
                            {formatRequestedWindow(order.requested_delivery_window_end) ?? 'Not set'}
                          </div>
                        </div>
                      </dd>
                    </div>
                  )}
                </dl>
                {order && <div className="delivery-panel">
                  {order.delivery_instructions && <p>{order.delivery_instructions}</p>}
                  {deliveryPoint(order) && <details><summary>Preview drop-off map</summary>
                    <DeliveryMap markers={[{ ...deliveryPoint(order)!, label: 'Drop-off' }]} />
                  </details>}
                  {!isClosedOrder(order.status) && !cancellationDrafts[delivery.id] && (
                    <a className="btn btn-secondary" href={directionsUrl(order.delivery_address, deliveryPoint(order))} target="_blank" rel="noreferrer">Directions</a>
                  )}
                </div>}
                {order && order.status.toLowerCase() === 'delivered' && (
                  <ReturnedContainersForm deliveryId={delivery.id} />
                )}
                {order?.cancellation_reason && (
                  <div className="delivery-panel notice notice-error driver-cancelled">
                    <strong>Cancellation reason</strong>
                    <p>{order.cancellation_reason}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

function ReturnedContainersForm({ deliveryId }: { deliveryId: number }) {
  const [quantity, setQuantity] = useState('')
  const [recordedQuantity, setRecordedQuantity] = useState<number | null>(null)
  const [checkingExisting, setCheckingExisting] = useState(true)
  const [lookupError, setLookupError] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadExistingReturn() {
      const { data, error } = await supabase.rpc('get_returned_containers', {
        target_delivery_id: deliveryId,
      })

      if (cancelled) return

      setCheckingExisting(false)
      if (error) {
        setLookupError(true)
        setState('error')
        return
      }

      if (data !== null && data !== undefined) {
        setRecordedQuantity(Number(data))
      }
    }

    void loadExistingReturn()
    return () => {
      cancelled = true
    }
  }, [deliveryId])

  async function recordReturnedContainers() {
    const parsedQuantity = Number(quantity)

    if (!quantity.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
      setState('error')
      setMessage('Enter a whole number (0 or greater).')
      return
    }

    setState('saving')
    setMessage('')

    const { error } = await supabase.rpc('record_returned_containers', {
      returned_quantity: parsedQuantity,
      target_delivery_id: deliveryId,
    })

    if (error) {
      setState('error')
      setMessage(error.message)
      return
    }

    setState('success')
    setRecordedQuantity(parsedQuantity)
  }

  if (recordedQuantity !== null) {
    return (
      <div className="delivery-panel notice">
        <strong>{recordedQuantity} empty containers returned.</strong>
      </div>
    )
  }

  if (checkingExisting) {
    return (
      <div className="delivery-panel notice">
        <span role="status">Checking returned containers...</span>
      </div>
    )
  }

  if (lookupError) {
    return (
      <div className="delivery-panel notice notice-error">
        <p role="alert">
          Returned containers could not be verified. Apply the latest database
          migration before recording a new value.
        </p>
      </div>
    )
  }

  return (
    <form
      className="delivery-panel driver-form"
      onSubmit={(event) => {
        event.preventDefault()
        void recordReturnedContainers()
      }}
    >
      <div>
        <label htmlFor={`returned-containers-${deliveryId}`}>
          How many empty containers were returned?
        </label>
        <p className="driver-hint">Count the containers collected from this customer.</p>
      </div>
      <div className="driver-controls">
        <input
          id={`returned-containers-${deliveryId}`}
          name="returnedContainers"
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          placeholder="e.g. 2"
          className="driver-qty"
          value={quantity}
          onChange={(event) => {
            setQuantity(event.target.value)
            if (state !== 'idle') {
              setState('idle')
              setMessage('')
            }
          }}
          aria-describedby={`returned-containers-message-${deliveryId}`}
        />
        <span className="driver-hint">containers</span>
        <button type="submit" disabled={state === 'saving' || checkingExisting}>
          {state === 'saving' ? 'Saving...' : 'Save returned containers'}
        </button>
      </div>
      <p
        id={`returned-containers-message-${deliveryId}`}
        role={state === 'error' ? 'alert' : 'status'}
        className="driver-message"
      >
        {message}
      </p>
    </form>
  )
}

function CancelDeliveryForm({
  deliveryId,
  open,
  onOpenChange,
  onCancelled,
}: {
  deliveryId: number
  open: boolean
  onOpenChange: (isOpen: boolean) => void
  onCancelled: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function cancelDelivery() {
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setError('Enter a reason for cancelling this delivery.')
      return
    }

    setSaving(true)
    setError('')
    const { error: cancellationError } = await supabase.rpc('cancel_rider_delivery', {
      target_delivery_id: deliveryId,
      cancellation_reason: trimmedReason,
    })
    setSaving(false)

    if (cancellationError) {
      setError(cancellationError.message)
      return
    }

    onCancelled(trimmedReason)
  }

  if (!open) return null

  return (
    <form
      className="delivery-panel driver-form"
      onSubmit={(event) => {
        event.preventDefault()
        void cancelDelivery()
      }}
    >
      <label htmlFor={`cancellation-reason-${deliveryId}`}>
        Why is this delivery being cancelled?
      </label>
      <input
        id={`cancellation-reason-${deliveryId}`}
        type="text"
        value={reason}
        onChange={(event) => {
          setReason(event.target.value)
          setError('')
        }}
        placeholder="e.g. Customer requested cancellation"
        maxLength={500}
        aria-describedby={`cancellation-error-${deliveryId}`}
      />
      <div className="driver-controls">
        <button type="submit" disabled={saving} className="driver-cancel-button">
          {saving ? 'Cancelling...' : 'Confirm cancellation'}
        </button>
        <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => onOpenChange(false)}>
          Keep delivery
        </button>
      </div>
      <p
        id={`cancellation-error-${deliveryId}`}
        role={error ? 'alert' : 'status'}
        className="driver-message"
      >
        {error}
      </p>
    </form>
  )
}

function SummaryCard({
  label,
  value,
  description,
}: {
  label: string
  value: number | string
  description: string
}) {
  return (
    <article className="card card-section driver-stat">
      <p className="driver-stat-label">{label}</p>
      <p className="driver-stat-number">{value}</p>
      <p className="driver-hint">{description}</p>
    </article>
  )
}
