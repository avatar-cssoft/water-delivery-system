import { Link } from 'react-router-dom'
import { PAYMENT_METHODS } from '../lib/payment'
import { useStation } from '../components/useStation'

export default function Help() {
  const station = useStation()

  return (
    <main className="page page-narrow help-page stack">
      <div>
        <h1>Help</h1>
        <p>How ordering works, and how to reach the station.</p>
      </div>

      <section className="stack" aria-labelledby="help-order">
        <h2 id="help-order">How ordering works</h2>
        <ol>
          <li>Pick a station from the list.</li>
          <li>Choose your water in its catalog and add it to your cart.</li>
          <li>At checkout, pick a saved address and a payment method.</li>
          <li>Track the order from <Link to="/orders">My orders</Link>. When a rider is on the way, you can follow the delivery on a map.</li>
        </ol>
      </section>

      <section className="stack" aria-labelledby="help-payment">
        <h2 id="help-payment">Paying</h2>
        <ul>
          {PAYMENT_METHODS.map(method => (
            <li key={method.id}><strong>{method.label}.</strong> {method.summary}</li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-labelledby="help-ready">
        <h2 id="help-ready">Have ready</h2>
        <p>
          For a refill, have your empty jug ready. The rider swaps it for a full one. A new
          container comes with its own, so there is nothing to swap.
        </p>
      </section>

      <section className="stack" aria-labelledby="help-contact">
        <h2 id="help-contact">Contact the station</h2>
        {station.phone ? (
          <p>
            Call <a href={`tel:${station.phone}`}>{station.phone}</a> about an order, including
            to change or cancel one. Call the station, not the rider.
          </p>
        ) : (
          <p>
            Contact the station about an order, including to change or cancel one. Contact the
            station, not the rider.
          </p>
        )}
      </section>

      <p>
        See also the <Link to="/privacy">Privacy notice</Link> and <Link to="/accessibility">Accessibility</Link> settings.
      </p>
    </main>
  )
}
