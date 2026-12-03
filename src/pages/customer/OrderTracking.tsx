import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DeliveryMap from '../../components/DeliveryMap'
import Stamp from '../../components/Stamp'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { deliveryPoint, type RiderPosition } from '../../lib/deliveryMap'
import { supabase } from '../../lib/supabase'
import { customerLoginPath } from '../../lib/navigation'
import { formatPrice } from '../../lib/api/products'
import PaymentStep from '../../components/PaymentStep'
import { useStation } from '../../components/useStation'
import { useReorder } from '../../components/useReorder'
import { withTimeout } from '../../lib/network'
import { fetchPaymentDetails, stationArea, type PaymentDetails } from '../../lib/stations'
import { isDigitalPayment, paymentLabel, paymentStatusLabel } from '../../lib/payment'
import {
  TRACKING_STEPS,
  fetchCustomerOrders,
  fetchOrderDetails,
  itemSummary,
  orderReference,
  orderState,
  shortDate,
  stampLabel,
  statusLabel,
  trackingStep,
  updatedAgo,
  type CustomerOrder,
  type OrderDetails,
} from '../../lib/orders'

const STEP_LABELS = ['Placed', 'Preparing', 'Out for delivery', 'Delivered']

export default function OrderTracking() {
  const { orderId } = useParams()
  return <TrackingView key={orderId ?? 'list'} orderId={orderId} />
}

function clockTime(value: string) {
  return new Date(value).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
}

const dateAndTime = (value: string) => `${shortDate(value)}, ${clockTime(value)}`

const POLL_MS = 10_000
const POLL_MAX_MS = 60_000

function TrackingView({ orderId }: { orderId?: string }) {
  const primaryStation = useStation()
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [refreshFailing, setRefreshFailing] = useState(false)
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails>({})
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null)
  const [userId, setUserId] = useState('')
  const [details, setDetails] = useState<Map<number, OrderDetails>>(new Map())
  const [position, setPosition] = useState<{ data: RiderPosition; stale: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [problem, setProblem] = useState('')
  const [login, setLogin] = useState(false)
  const [locationUnavailable, setLocationUnavailable] = useState(false)
  // Set when a refresh sees the order become delivered, so its stamp lands once.
  const [justDelivered, setJustDelivered] = useState(false)
  const { reorder, busy, problem: reorderProblem } = useReorder()

  useEffect(() => {
    let active = true
    let running = false
    let lastStatus: string | undefined
    let failures = 0
    let timer: number | undefined
    /** True when the page was brought up to date. */
    async function refresh(): Promise<boolean> {
      if (running) return true
      running = true
      try {
        const { data: { session }, error: authError } = await withTimeout(supabase.auth.getSession())
        if (!active) return true
        if (authError) throw authError
        if (!session) {
          setLogin(true)
          setOrders([])
          setPosition(null)
          return true
        }
        setLogin(false)
        if (orderId && !/^[1-9]\d*$/.test(orderId)) {
          setOrders([])
          setPosition(null)
          return true
        }
        const { orders: ownOrders, legacy: migrationPending } = await fetchCustomerOrders(session.user.id, orderId)
        if (!active) return true
        setUserId(session.user.id)
        setOrders(ownOrders)
        setProblem('')
        setUpdatedAt(Date.now())
        setRefreshFailing(false)
        const status = orderId ? ownOrders[0]?.status : undefined
        if (status && lastStatus && status !== lastStatus && orderState(status) === 'delivered') {
          setJustDelivered(true)
        }
        lastStatus = status
        if (!migrationPending && orderId && ownOrders[0]?.status === 'out_for_delivery') {
          const { data: latest, error: locationError } = await withTimeout(supabase.rpc('get_delivery_position', { target_order_id: orderId }))
          if (active) {
            const data = latest as RiderPosition | null
            setPosition(!locationError && data ? { data, stale: Date.now() - Date.parse(data.captured_at) > 60000 } : null)
            setLocationUnavailable(Boolean(locationError))
          }
        } else {
          setPosition(null)
          setLocationUnavailable(migrationPending)
        }
        return true
      } catch {
        if (active) {
          setPosition(null)
          setLocationUnavailable(true)
          setProblem('Order updates are temporarily unavailable.')
          setRefreshFailing(true)
        }
        return false
      } finally {
        running = false
      }
    }

    // Poll gently: slower after a finished order, backing off after failures, and not at
    // all while the tab is hidden. Coming back to the tab refreshes straight away.
    function schedule() {
      window.clearTimeout(timer)
      if (!active || document.hidden) return
      const base = lastStatus && orderState(lastStatus) !== 'active' ? POLL_MAX_MS : POLL_MS
      timer = window.setTimeout(() => { void tick() }, Math.min(base * 2 ** failures, POLL_MAX_MS))
    }
    async function tick() {
      failures = (await refresh()) ? 0 : failures + 1
      schedule()
    }
    function wake() {
      if (document.hidden) {
        window.clearTimeout(timer)
        return
      }
      window.clearTimeout(timer)
      void tick()
    }
    void tick()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      active = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [orderId, attempt])

  // Keeps "Last updated N min ago" current without re-requesting anything.
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(clock)
  }, [])

  const digitalOrder = isDigitalPayment(orders?.[0]?.payment_method)
  useEffect(() => {
    if (!orderId || !digitalOrder) return
    let active = true
    void fetchPaymentDetails().then(details => { if (active) setPaymentDetails(details) })
    return () => { active = false }
  }, [orderId, digitalOrder])

  // Totals and items change only when an order appears or changes status, not every poll.
  const detailsKey = (orders ?? []).map(item => `${item.id}:${item.status}`).join(',')
  useEffect(() => {
    if (!userId || !detailsKey) return
    let active = true
    const wanted = detailsKey.split(',').map(entry => {
      const [id, ...status] = entry.split(':')
      return { id: Number(id), status: status.join(':') }
    })
    void fetchOrderDetails(userId, wanted).then(result => {
      if (active) setDetails(result)
    })
    return () => { active = false }
  }, [userId, detailsKey])

  const order = orders?.[0]
  const destination = deliveryPoint(order)
  const riderPosition = order?.status === 'out_for_delivery' ? position?.data ?? null : null

  // Orders in progress are pinned to the top; the rest stay newest first.
  const sorted = [...(orders ?? [])].sort((a, b) =>
    Number(orderState(b.status) === 'active') - Number(orderState(a.status) === 'active') || b.id - a.id,
  )

  return (
    <main className="page page-column delivery-tracking">
      <header className="page-heading">
        <h1>{orderId ? 'Track order' : 'My orders'}</h1>
        {orderId && <Link className="btn-text" to="/orders">All my orders</Link>}
      </header>
      {updatedAt !== null && !login && (
        <p className="muted-note last-updated">
          {refreshFailing ? 'We couldn’t refresh just now. ' : ''}Last updated {updatedAgo(updatedAt, now)}.
        </p>
      )}
      <div className="stack">
        {problem && (
          <ErrorCard message={problem} retryLabel="Retry order updates" onRetry={() => {
            setProblem('')
            setAttempt(previous => previous + 1)
          }} />
        )}
        {login && (
          <EmptyState message="Log in to view your orders.">
            <Link className="btn" to={customerLoginPath(orderId ? `/orders/${orderId}/track` : '/orders')}>Log in</Link>
          </EmptyState>
        )}
        {!login && !problem && !orders && <Skeleton label="Loading orders…" />}
        {!login && orders?.length === 0 && (
          <EmptyState message={orderId ? 'Order unavailable.' : 'You have no orders yet.'}>
            <Link className="btn" to={orderId ? '/orders' : '/stations'}>{orderId ? 'See my orders' : 'Browse stations'}</Link>
          </EmptyState>
        )}
        {!orderId && sorted.length > 0 && (
          <section className="card" aria-labelledby="orders-station">
            <div className="station-strip">
              <div>
                <h2 id="orders-station">{primaryStation.name}</h2>
                <p>{stationArea(primaryStation)}</p>
              </div>
            </div>
            <ul className="order-rows" role="list">
              {sorted.map(item => {
                const extra = details.get(item.id)
                const state = orderState(item.status)
                // Orders still in progress are tracked, not repeated.
                const repeatable = state !== 'active' && (extra?.items.length ?? 0) > 0
                return (
                  <li key={item.id} className="order-row">
                    <Stamp state={state} seal={item.status === 'out_for_delivery'} label={stampLabel(item)} size={36} />
                    <div className="order-row-main">
                      <Link className="order-link justify-self-start" to={`/orders/${item.id}/track`}>{orderReference(item)}</Link>
                      {item.order_date && <p className="tabular">
                        Placed <time dateTime={item.order_date}>{shortDate(item.order_date)}</time>
                      </p>}
                      {extra && extra.items.length > 0 && <p>{itemSummary(extra.items)}</p>}
                    </div>
                    <div className="order-row-end">
                      {extra?.total != null && <strong>{formatPrice(extra.total)}</strong>}
                      <span className="order-status" data-state={state}>{statusLabel(item.status)}</span>
                    </div>
                    {repeatable && (
                      <div className="order-row-action">
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact"
                          disabled={busy !== null}
                          aria-label={`Reorder ${orderReference(item)}`}
                          onClick={() => void reorder(item.id, extra?.items ?? [], 'that order')}
                        >
                          {busy === item.id ? 'Adding…' : 'Reorder'}
                        </button>
                        {reorderProblem?.key === item.id && <p role="alert">{reorderProblem.message}</p>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        {orderId && order && (
          <OrderStatus
            order={order}
            details={details.get(order.id)}
            justDelivered={justDelivered}
            destination={destination}
            riderPosition={riderPosition}
            stale={position?.stale ?? false}
            locationUnavailable={locationUnavailable}
            userId={userId}
            stationPhone={primaryStation.phone}
            paymentDetails={paymentDetails}
            reorder={{ busy: busy === order.id, disabled: busy !== null, problem: reorderProblem?.key === order.id ? reorderProblem.message : '', run: items => void reorder(order.id, items, 'that order') }}
          />
        )}
      </div>
    </main>
  )
}

function OrderStatus({ order, details, justDelivered, destination, riderPosition, stale, locationUnavailable, userId, stationPhone, paymentDetails, reorder }: {
  order: CustomerOrder
  details?: OrderDetails
  justDelivered: boolean
  destination: ReturnType<typeof deliveryPoint>
  riderPosition: RiderPosition | null
  stale: boolean
  locationUnavailable: boolean
  userId: string
  stationPhone?: string
  paymentDetails: PaymentDetails
  reorder: { busy: boolean; disabled: boolean; problem: string; run: (items: OrderDetails['items']) => void }
}) {
  const state = orderState(order.status)
  const current = trackingStep(order.status)
  const hasMap = Boolean(destination || riderPosition)

  return (
    <>
      {/* Orders without a pin show the status steps only. */}
      {hasMap && (
        <div className="tracking-map">
          <DeliveryMap markers={[
            ...(destination ? [{ ...destination, label: 'Drop-off' }] : []),
            ...(riderPosition ? [{ ...riderPosition, label: 'Rider', rider: true }] : []),
          ]} />
          {state === 'active' && order.status !== 'out_for_delivery' && !locationUnavailable &&
            <p>Location appears when your rider starts the delivery.</p>}
        </div>
      )}
      <section className="card">
        <div className="card-section stack">
          <div className="tracking-title">
            <h2>{orderReference(order)}</h2>
            <span role="status" className="tracking-status" data-status={order.status}>{statusLabel(order.status)}</span>
          </div>
          {(current >= 0 || state === 'cancelled') && (
            <ol className="tracking-steps" role="list" aria-label="Delivery progress">
              {TRACKING_STEPS.map((step, index) => {
                const delivered = state === 'delivered'
                const complete = index < current || (delivered && index === current)
                const isCurrent = index === current
                // Only two times are recorded: when the order was placed and when its status last changed.
                const time = index === 0 ? order.order_date : isCurrent ? order.tracking_updated_at : null
                return (
                  <li
                    key={step}
                    data-complete={complete}
                    data-reached={current >= 0 && index <= current}
                    aria-current={isCurrent ? 'step' : undefined}
                  >
                    <span aria-hidden="true">
                      {state === 'cancelled' ? <Stamp state="cancelled" size={30} />
                        : complete ? <Stamp state="delivered" size={30} land={justDelivered && isCurrent} />
                          : isCurrent ? <Stamp state="active" size={32} seal={step === 'out_for_delivery'} />
                            : <i className="step-pending" />}
                    </span>
                    {isCurrent ? <strong>{STEP_LABELS[index]}</strong> : <span>{STEP_LABELS[index]}</span>}
                    {complete && !isCurrent && <span className="sr-only">done</span>}
                    {time && state !== 'cancelled' && (
                      <time dateTime={time}><span>{shortDate(time)}</span> <span>{clockTime(time)}</span></time>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
          {state === 'delivered' && details && details.items.length > 0 && (
            <div className="tracking-reorder">
              <button type="button" className="btn btn-block" disabled={reorder.disabled} onClick={() => reorder.run(details.items)}>
                {reorder.busy ? 'Adding to your cart…' : 'Reorder'}
              </button>
              {reorder.problem && <p role="alert">{reorder.problem}</p>}
            </div>
          )}
          {state === 'cancelled' && (
            <div className="notice">
              <p>
                This order was cancelled{order.tracking_updated_at ? ` on ${dateAndTime(order.tracking_updated_at)}` : ''}.
                {details?.cancellationReason && ` Reason: ${details.cancellationReason}`}
              </p>
            </div>
          )}
          {order.status === 'out_for_delivery' && <p className="tracking-location">
            {riderPosition ? <>
              {stale ? 'Last known rider location' : 'Rider location'} updated{' '}
              <time dateTime={riderPosition.captured_at}>{dateAndTime(riderPosition.captured_at)}</time>
            </> : locationUnavailable
              ? 'Rider location is unavailable. You can still check your order status here.'
              : 'Waiting for a rider location update.'}
          </p>}
        </div>
        <div className="card-section tracking-detail">
          <strong>Drop-off address</strong>
          <p>{order.delivery_address}</p>
        </div>
        {details?.instructions && (
          <div className="card-section tracking-detail">
            <strong>Delivery instructions</strong>
            <p>{details.instructions}</p>
          </div>
        )}
        {(order.barangay || order.landmark || (order.floors ?? 0) > 0) && (
          <div className="card-section tracking-detail">
            <strong>Where to find you</strong>
            <p>
              {[order.barangay, order.landmark && `Landmark: ${order.landmark}`,
                (order.floors ?? 0) > 0 && `${order.floors} ${order.floors === 1 ? 'floor' : 'floors'} up`]
                .filter(Boolean).join(' · ')}
            </p>
          </div>
        )}
        {details && details.items.length > 0 && (
          <div className="card-section tracking-detail">
            <strong>Items</strong>
            <p className="tabular">
              {itemSummary(details.items)}
              {details.total != null && ` · ${formatPrice(details.total)}`}
            </p>
            {(order.empties_to_collect ?? 0) > 0 && (
              <p>Have {order.empties_to_collect} empty {order.empties_to_collect === 1 ? 'jug' : 'jugs'} ready for the rider.</p>
            )}
          </div>
        )}
        {order.payment_method && (
          <div className="card-section tracking-detail">
            <strong>Payment</strong>
            <p className="tabular">
              {paymentLabel(order.payment_method)} · <span className="payment-status" data-status={order.payment_status ?? 'unpaid'}>
                {paymentStatusLabel(order.payment_status, order.payment_method)}
              </span>
            </p>
            {order.subtotal != null && order.total_amount != null && (
              <dl className="totals">
                <div><dt>Subtotal</dt><dd>{formatPrice(Number(order.subtotal))}</dd></div>
                <div><dt>Delivery fee</dt><dd>{formatPrice(Number(order.delivery_fee ?? 0))}</dd></div>
                <div className="grand-total"><dt>Total</dt><dd>{formatPrice(Number(order.total_amount))}</dd></div>
              </dl>
            )}
          </div>
        )}
        {isDigitalPayment(order.payment_method) && state === 'active' && userId && order.total_amount != null && (
          <div className="card-section">
            <PaymentStep
              orderId={order.id}
              userId={userId}
              method={order.payment_method}
              status={order.payment_status}
              total={Number(order.total_amount)}
              reference={order.payment_reference}
              details={paymentDetails}
            />
          </div>
        )}
        {stationPhone && state === 'active' && (
          <div className="card-section tracking-detail">
            <a className="btn btn-secondary" href={`tel:${stationPhone}`}>Call the station</a>
            <p className="muted-note">To change or cancel this order, call the station, not the rider.</p>
          </div>
        )}
      </section>
    </>
  )
}
