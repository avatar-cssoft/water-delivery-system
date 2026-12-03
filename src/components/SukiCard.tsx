import { Link } from 'react-router-dom'
import Stamp from './Stamp'
import { useReorder } from './useReorder'
import { itemSummary, orderState, stampLabel, type CustomerOrder, type OrderDetails } from '../lib/orders'
import { stationArea, type Station } from '../lib/stations'

/** The customer's card for a station: past orders as stamps, and Reorder. */
export default function SukiCard({ station, orders, details }: {
  station: Station
  /** Newest first. */
  orders: CustomerOrder[]
  details: Map<number, OrderDetails>
}) {
  const { reorder, busy, problem } = useReorder()

  // Stamps read oldest to newest, then the free slot for the next order.
  const history = orders.slice(0, 10).reverse()
  const lastOrder = orders.find((order) => orderState(order.status) !== 'cancelled')
  const lastItems = (lastOrder && details.get(lastOrder.id)?.items) || []

  return (
    <section className="card suki-card" aria-labelledby="suki-heading">
      <div className="station-strip">
        <div>
          <h2 id="suki-heading">Your stations</h2>
          <p>{station.name} · {stationArea(station)}</p>
        </div>
      </div>
      <div className="card-section">
        <ol className="stamp-row" role="list" aria-label="Your recent orders, oldest first">
          {history.map((order) => (
            <li key={order.id}>
              <Stamp
                state={orderState(order.status)}
                seal={order.status === 'out_for_delivery'}
                label={stampLabel(order)}
                size={32}
              />
            </li>
          ))}
          <li><Stamp state="slot" label="Your next order" size={32} /></li>
        </ol>
        {lastItems.length > 0 ? <>
          <p className="tabular">Last order: {itemSummary(lastItems)}</p>
          <button type="button" className="btn btn-block" disabled={busy !== null} onClick={() => void reorder(lastOrder?.id ?? 0, lastItems)}>
            {busy !== null ? 'Adding to your cart…' : 'Reorder'}
          </button>
        </> : (
          <Link className="btn btn-block" to={station.storefront ?? '/stations'}>Order again</Link>
        )}
        {problem && <p role="alert">{problem.message}</p>}
      </div>
    </section>
  )
}
