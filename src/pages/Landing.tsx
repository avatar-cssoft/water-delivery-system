import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Stamp from '../components/Stamp'
import StationCard from '../components/StationCard'
import { JugIcon, PinIcon, StationIcon, TruckIcon } from '../components/Icons'
import { useStation } from '../components/useStation'
import { formatPrice } from '../lib/format'
import { PAYMENT_METHODS } from '../lib/payment'
import { hoursText, openStatus, orderableStations, primaryStation } from '../lib/stations'
import jug from '../assets/images/products/water-refill.jpg'
import jugSmall from '../assets/images/products/water-refill-640.jpg'

const STEPS: { title: string; body: string; icon: ReactNode; tone: string }[] = [
  { title: 'Pick a station', body: 'Browse local refill stations and open the one you want.', icon: <StationIcon />, tone: 'sky' },
  { title: 'Order refills', body: 'Choose containers and quantities from the station’s storefront.', icon: <JugIcon />, tone: 'cyan' },
  { title: 'Pin your drop-off', body: 'Choose a saved address and confirm the pin on the map.', icon: <PinIcon />, tone: 'blue' },
  { title: 'Track your rider', body: 'Follow the delivery on a live map once your rider sets off.', icon: <TruckIcon />, tone: 'amber' },
]

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

// Small line icons for the delivery facts (24px grid, 1.8 stroke).
function FactIcon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}
const ICON = {
  fee: 'M3 6h11v9H3z M14 9h4l3 3v3h-7 M7 18.5a1.5 1.5 0 1 0 0-.01 M17 18.5a1.5 1.5 0 1 0 0-.01',
  stairs: 'M4 20h4v-4h4v-4h4V8h4',
  jug: 'M9 3h6 M10 3v3 M14 3v3 M7 9a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z M7 13h10',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 7v5l3 2',
  wallet: 'M4 7h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4z M4 7l12-3v3 M17 13h.01',
  pin: 'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z M12 7.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
}

/** Two layers of moving water along a band's edge. Decorative and motion-safe. */
function Waves({ flip = false }: { flip?: boolean }) {
  const d = 'M0 45 Q180 5 360 45 T720 45 T1080 45 T1440 45 T1800 45 T2160 45 T2520 45 T2880 45 V90 H0Z'
  return (
    <div className={flip ? 'waves waves-flip' : 'waves'} aria-hidden="true">
      <svg className="wave wave-back" viewBox="0 0 2880 90" preserveAspectRatio="none"><path d={d} /></svg>
      <svg className="wave wave-front" viewBox="0 0 2880 90" preserveAspectRatio="none"><path d={d} /></svg>
    </div>
  )
}

/** Rising bubbles behind a band's content. Decorative and motion-safe. */
function Bubbles() {
  const spots = [[8, 10, 0], [18, 6, 1.8], [30, 14, 3.1], [44, 8, 0.9], [58, 12, 4.2], [70, 6, 2.4], [82, 10, 5.3], [92, 7, 1.2]]
  return (
    <div className="bubbles" aria-hidden="true">
      {spots.map(([left, size, delay]) => (
        <span key={left} style={{ left: `${left}%`, width: size, height: size, animationDelay: `${delay}s` }} />
      ))}
    </div>
  )
}

/** The public front page, for first-time visitors who aren't signed in. */
export default function Landing() {
  const station = useStation()
  const taking = orderableStations.length
  // Until the stations row loads (or when it can't), `station` is the built-in fallback whose
  // fee, floor, minimum and hours are placeholders. Only show those once they are real.
  const live = station !== primaryStation
  const city = station.area
  const zones = (station.zones ?? []).map((zone) => zone.barangay)
  const status = live ? openStatus(station) : null
  const hours = live ? hoursText(station) : null

  const facts: { icon: string; title: string; body: string }[] = []
  if (live && station.deliveryFee != null) {
    facts.push({
      icon: ICON.fee,
      title: station.deliveryFee === 0 ? 'Free delivery' : `${formatPrice(station.deliveryFee)} delivery`,
      body: 'Flat fee anywhere in the station’s delivery zones.',
    })
  }
  if (live && station.floorSurcharge) {
    const free = station.freeFloors ?? 0
    facts.push({
      icon: ICON.stairs,
      title: free > 0 ? `First ${plural(free, 'floor', 'floors')} up free` : 'Stairs',
      body: `${formatPrice(station.floorSurcharge)} for each floor after that. You set the floor at checkout.`,
    })
  }
  if (live && station.minimumGallons) {
    facts.push({
      icon: ICON.jug,
      title: `${plural(station.minimumGallons, 'gallon', 'gallons')} minimum`,
      body: 'Mix refills and new containers to reach it.',
    })
  }
  if (hours) facts.push({ icon: ICON.clock, title: hours, body: status ? `${status.label}.` : 'Orders are taken during opening hours.' })
  facts.push({
    icon: ICON.wallet,
    title: PAYMENT_METHODS.map((method) => method.label).join(', ').replace(/, ([^,]*)$/, ' or $1'),
    body: 'For digital payments, enter the reference number at checkout.',
  })
  if (zones.length > 0) facts.push({ icon: ICON.pin, title: `${plural(zones.length, 'barangay', 'barangays')}`, body: 'Type yours on the stations page to check.' })

  return (
    <main className="page landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <Bubbles />
        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            {zones.length > 0 && (
              <p className="landing-kicker rise">
                <FactIcon d={ICON.pin} />
                {city ? `${city} · ` : ''}{plural(zones.length, 'barangay', 'barangays')} covered
              </p>
            )}
            <h1 id="landing-title" className="rise" style={{ '--delay': '80ms' } as CSSProperties}>
              Water refills from a station near you.
            </h1>
            <p className="rise" style={{ '--delay': '160ms' } as CSSProperties}>
              Avatar puts local water refill stations in one place. Choose a station, order
              5&#8209;gallon refills to your door, and follow your rider on the map until the jugs arrive.
            </p>
            <div className="landing-actions rise" style={{ '--delay': '240ms' } as CSSProperties}>
              <Link className="btn" to="/stations">Order water</Link>
            </div>
            <p className="landing-hero-login rise" style={{ '--delay': '320ms' } as CSSProperties}>
              Already have an account? <Link to="/login">Log in</Link>
            </p>
          </div>
          <div className="landing-hero-photo rise" style={{ '--delay': '120ms' } as CSSProperties}>
            <img
              src={jug}
              srcSet={`${jugSmall} 640w, ${jug} 1254w`}
              sizes="(min-width: 60rem) 28rem, 90vw"
              alt="A full 5-gallon refill jug"
              width="1254"
              height="1254"
              fetchPriority="high"
            />
            <Stamp state="slot" size={112} land />
            {live && (station.deliveryFee != null || hours) && (
              <div className="landing-float bob" aria-hidden="true">
                <span>{station.name}</span>
                {station.deliveryFee != null && <strong className="tabular">{formatPrice(station.deliveryFee)} delivery</strong>}
                {hours && <small>{hours}</small>}
              </div>
            )}
          </div>
        </div>
        <Waves />
      </section>

      {zones.length > 0 && (
        <div className="landing-marquee" aria-label={`Delivers to ${zones.length} barangays`} role="img">
          <div className="marquee" aria-hidden="true">
            {[...zones, ...zones].map((zone, index) => (
              <span key={`${zone}-${index}`}><FactIcon d={ICON.pin} />{zone}</span>
            ))}
          </div>
        </div>
      )}

      <section className="landing-section" aria-labelledby="steps-title">
        <p className="landing-eyebrow">How ordering works</p>
        <h2 id="steps-title">From empty jug to your door</h2>
        <ol className="landing-steps" role="list">
          {STEPS.map((step, index) => (
            <li key={step.title} className="lift rise" style={{ '--delay': `${index * 90}ms` } as CSSProperties}>
              <span className="landing-step-top">
                <span className="landing-step-icon" data-tone={step.tone}>{step.icon}</span>
                <span className="landing-step-number tabular" aria-hidden="true">0{index + 1}</span>
              </span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section landing-stations-section" aria-labelledby="stations-title">
        <div className="landing-section-heading">
          <p className="landing-eyebrow">Where to order</p>
          <h2 id="stations-title">{taking === 1 ? 'Our station' : 'Stations taking orders'}</h2>
          <Link className="btn-text" to="/stations">Search stations</Link>
        </div>
        <ul className="station-grid landing-stations" role="list">
          {orderableStations.map((listing) => (
            <li key={listing.name}><StationCard station={listing} /></li>
          ))}
        </ul>
      </section>

      {facts.length > 0 && (
        <section className="landing-section" aria-labelledby="facts-title">
          <p className="landing-eyebrow">Before you order</p>
          <h2 id="facts-title">Delivery details at {station.name}</h2>
          <ul className="landing-facts" role="list">
            {facts.map((fact, index) => (
              <li key={fact.title} className="rise" style={{ '--delay': `${index * 60}ms` } as CSSProperties}>
                <span className="landing-fact-icon"><FactIcon d={fact.icon} /></span>
                <span>
                  <strong>{fact.title}</strong>
                  <span>{fact.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="landing-close" aria-labelledby="close-title">
        <Waves flip />
        <Bubbles />
        <div className="landing-close-inner">
          <h2 id="close-title">Order before the jug runs dry.</h2>
          <div className="landing-actions">
            <Link className="btn" to="/stations">Order water</Link>
            <Link className="btn btn-secondary" to="/register">Create an account</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
