import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Stamp from './Stamp'
import { getProducts } from '../lib/api/products'
import { addOrderToCart } from '../lib/cart'
import { itemSummary, orderState, stampLabel, type CustomerOrder, type OrderDetails } from '../lib/orders'
import { stationArea, type Station } from '../lib/stations'

/** The customer's card for a station: past orders as stamps, and Reorder. */
export default function SukiCard({ station, orders, details }: {
  station: Station
  /** Newest first. */
  orders: CustomerOrder[]
  details: Map<number, OrderDetails>
}) {
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')

  // Stamps read oldest to newest, then the free slot for the next order.
  const history = orders.slice(0, 10).reverse()
  const lastOrder = orders.find((order) => orderState(order.status) !== 'cancelled')
  const lastItems = (lastOrder && details.get(lastOrder.id)?.items) || []

  async function reorder() {
    setAdding(true)
    setProblem('')
    try {
      const { added, missed } = addOrderToCart(lastItems, await getProducts())
      if (added === 0) {
        setProblem('None of those items can be added right now. Check your cart or the station’s stock.')
        return
      }
      navigate('/cart', missed > 0 ? {
        state: {
          notice: `Added ${added} of ${added + missed} from your last order. ${missed} ${missed === 1 ? 'item' : 'items'} couldn’t be added because ${missed === 1 ? 'it is' : 'they are'} out of stock or no longer sold.`,
        },
      } : undefined)
    } catch {
      setProblem('We couldn’t load the station’s products. Check your connection and try again.')
    } finally {
      setAdding(false)
    }
  }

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
          <button type="button" className="btn btn-block" disabled={adding} onClick={() => void reorder()}>
            {adding ? 'Adding to your cart…' : 'Reorder'}
          </button>
        </> : (
          <Link className="btn btn-block" to={station.storefront ?? '/stations'}>Order again</Link>
        )}
        {problem && <p role="alert">{problem}</p>}
      </div>
    </section>
  )
}
