import { Link } from 'react-router-dom'
import Stamp from './Stamp'
import {
  feeText,
  hoursText,
  minimumText,
  openStatus,
  stationArea,
  type Station,
} from '../lib/stations'

/** Fee, minimum order and today's hours, as text, so none of it depends on colour. */
function StationFacts({ station }: { station: Station }) {
  const status = openStatus(station)
  const facts = [feeText(station), minimumText(station)].filter(Boolean)
  const hours = hoursText(station)
  if (!status && facts.length === 0) return null

  return (
    <ul className="station-facts" aria-label={`${station.name} delivery details`}>
      {status && (
        <li className="station-open" data-open={status.open}>
          <strong>{status.label}</strong>
        </li>
      )}
      {facts.map((fact) => <li key={fact}>{fact}</li>)}
      {hours && <li>{hours}</li>}
    </ul>
  )
}

/** One station listing. `orderCount` is the signed-in customer's orders there. */
export default function StationCard({ station, orderCount = 0 }: { station: Station; orderCount?: number }) {
  if (station.sample || !station.storefront) {
    // A sample listing: same card, but no link and no claim that it takes orders.
    return (
      <article className="station-card is-sample" aria-label={`${station.name}, sample listing, no photo`}>
        <div className="station-card-placeholder" aria-hidden="true">
          <Stamp state="slot" size={56} />
        </div>
        <div className="station-card-body">
          <h3>{station.name}</h3>
          <p>{stationArea(station)}</p>
          <div className="station-card-footer">
            <span className="sample-tag">Sample</span>
            <span className="station-card-note">Not taking orders</span>
          </div>
        </div>
      </article>
    )
  }

  return (
    <Link className="station-card" to={station.storefront}>
      {station.photo && <img src={station.photo} alt={`${station.name} storefront`} width="930" height="610" />}
      <div className="station-card-body">
        <h3>{station.name}</h3>
        <p>{stationArea(station)}</p>
        <StationFacts station={station} />
        <div className="station-card-footer">
          <span className="station-card-action">
            Shop this station
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M14 6l6 6-6 6" /></svg>
          </span>
          {orderCount > 0 && (
            <span className="stamp-chip">
              <Stamp state="delivered" size={20} />
              {orderCount} {orderCount === 1 ? 'order' : 'orders'}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
