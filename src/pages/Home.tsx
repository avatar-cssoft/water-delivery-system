import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Stamp from '../components/Stamp'
import SukiCard from '../components/SukiCard'
import StationCard from '../components/StationCard'
import { EmptyState, ErrorCard, Skeleton } from '../components/Feedback'
import { useNavRole } from '../components/useNavRole'
import { supabase } from '../lib/supabase'
import {
  fetchCustomerOrders,
  fetchOrderDetails,
  orderReference,
  orderState,
  statusLabel,
  type CustomerOrder,
  type OrderDetails,
} from '../lib/orders'
import { useStation } from '../components/useStation'
import { matchingBarangays, normalizeBarangay } from '../lib/stations'

type History = { orders: CustomerOrder[]; details: Map<number, OrderDetails> }

/** The signed-in customer's orders, for the cards above the station list. */
function useOrderHistory(enabled: boolean) {
  const [history, setHistory] = useState<History | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let active = true
    async function load() {
      try {
        const { data: { session }, error } = await supabase.auth.getSession()
        if (error || !session) throw error ?? new Error('No session')
        const { orders } = await fetchCustomerOrders(session.user.id)
        // Only the cards' orders need their items.
        const details = await fetchOrderDetails(session.user.id, orders.slice(0, 10))
        if (active) setHistory({ orders, details })
      } catch {
        if (active) setFailed(true)
      }
    }
    void load()
    return () => { active = false }
  }, [enabled, attempt])

  return {
    history: enabled ? history : null,
    failed: enabled && failed,
    retry: () => { setFailed(false); setAttempt((previous) => previous + 1) },
  }
}

function ActiveOrder({ order }: { order: CustomerOrder }) {
  const out = order.status === 'out_for_delivery'
  return (
    <Link className={out ? 'active-order is-out' : 'active-order'} to={`/orders/${order.id}/track`}>
      <Stamp state="active" seal={out} size={40} />
      <span>
        <strong>{statusLabel(order.status)}</strong>
        <small className="tabular">{orderReference(order)}</small>
      </span>
      <b>Track</b>
    </Link>
  )
}

export default function Home() {
  const { role } = useNavRole()
  const customer = role === 'customer'
  const { history, failed, retry } = useOrderHistory(customer)
  const [query, setQuery] = useState('')
  const [barangay, setBarangay] = useState('')
  const primaryStation = useStation()
  // Only stations that take orders are listed; sample listings never reach this page.
  const stations = [primaryStation]
  const single = stations.length === 1
  const barangayKey = normalizeBarangay(barangay)
  const zones = primaryStation.zones ?? []
  const matches = stations.filter(station =>
    [station.name, station.area].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    // With one station the barangay check answers a question instead of filtering the list.
    && (single || !barangayKey || matchingBarangays(station, barangay).length > 0),
  )
  const delivers = barangayKey ? matchingBarangays(primaryStation, barangay).length > 0 : null

  const orders = history?.orders ?? []
  const activeOrders = orders.filter(order => orderState(order.status) === 'active')
  // An order out for delivery matters most, then the newest one still in progress.
  const activeOrder = activeOrders.find(order => order.status === 'out_for_delivery') ?? activeOrders[0]
  const orderCount = orders.filter(order => orderState(order.status) !== 'cancelled').length
  // A returning customer gets the Suki Card and Reorder first; everyone else starts with stations.
  const returning = customer && Boolean(history) && orders.length > 0

  // Only worth asking when the station has delivery zones on record to answer from.
  const deliveryCheck = zones.length > 0 && (
    <div className="field home-search">
      <label htmlFor="barangay-search">{single ? 'Does the station deliver to you?' : 'Your barangay'}</label>
      <input
        id="barangay-search"
        type="search"
        list="barangay-options"
        autoComplete="off"
        placeholder="Your barangay, for example Irisan or Camp 7"
        value={barangay}
        onChange={event => setBarangay(event.target.value)}
      />
      <datalist id="barangay-options">
        {zones.map(zone => <option key={zone.barangay} value={zone.barangay} />)}
      </datalist>
      {single && delivers !== null && (
        <p className="home-verdict" role="status" data-delivers={delivers}>
          {delivers
            ? `${primaryStation.name} delivers to ${barangay.trim()}.`
            : `${primaryStation.name} doesn’t deliver to ${barangay.trim()} yet.`}
        </p>
      )}
    </div>
  )

  return (
    <main className={returning ? 'page home is-returning' : 'page home'}>
      <header className="home-heading">
        <h1>{returning ? 'Ready for your next refill?' : 'Find your water station'}</h1>
        {role === 'guest' && <Link className="btn-text justify-self-start" to="/login">Log in to reorder faster</Link>}
      </header>

      <div className="home-side">
        {customer && !history && !failed && (
          // Same height as the Suki Card, so the delivery check does not jump when orders arrive.
          <div className="home-loading"><Skeleton label="Loading your orders…" rows={1} /></div>
        )}
        {failed && <ErrorCard message="We couldn’t load your orders." onRetry={retry} />}
        {activeOrder && <ActiveOrder order={activeOrder} />}
        {returning && history && (
          <SukiCard station={primaryStation} orders={orders} details={history.details} />
        )}
        {!single && (
          <div className="field home-search">
            <label htmlFor="station-search">Search by station or area</label>
            <input id="station-search" type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </div>
        )}
        {deliveryCheck}
        {customer && (
          <nav className="quick-links" aria-label="Your shortcuts">
            <Link className="btn-text" to="/account/address-logbook">Saved addresses</Link>
            <Link className="btn-text" to="/settings">Settings</Link>
          </nav>
        )}
      </div>

      <section className="home-stations" aria-labelledby="stations-heading">
        <h2 id="stations-heading">{single ? 'Water station' : 'Stations'}</h2>
        {!single && (
          <p className="sr-only" role="status">
            {query.trim() || barangayKey ? `${matches.length} ${matches.length === 1 ? 'station' : 'stations'} found` : ''}
          </p>
        )}
        {matches.length > 0 ? (
          <ul className="station-grid" role="list">
            {matches.map(station => (
              <li key={station.name}>
                <StationCard station={station} orderCount={station === primaryStation ? orderCount : 0} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message={barangayKey
            ? `No stations deliver to ${barangay.trim()} yet`
            : `No station matches “${query.trim()}”`}>
            <button type="button" className="btn" onClick={() => { setQuery(''); setBarangay('') }}>Show all stations</button>
          </EmptyState>
        )}
        {single && <p className="home-note">More stations are coming.</p>}
      </section>
    </main>
  )
}
