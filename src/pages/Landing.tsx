import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Stamp from '../components/Stamp'
import StationCard from '../components/StationCard'
import { JugIcon, PinIcon, StationIcon, TruckIcon } from '../components/Icons'
import { orderableStations, sampleStations, stations } from '../lib/stations'
import jug from '../assets/images/products/water-refill.jpg'
import jugSmall from '../assets/images/products/water-refill-640.jpg'

const STEPS: { title: string; body: string; icon: ReactNode }[] = [
  { title: 'Pick a station', body: 'Browse local refill stations and open the one you want.', icon: <StationIcon /> },
  { title: 'Order refills', body: 'Choose containers and quantities from the station’s storefront.', icon: <JugIcon /> },
  { title: 'Pin your drop-off', body: 'Choose a saved address and confirm the pin on the map.', icon: <PinIcon /> },
  { title: 'Track your rider', body: 'Follow the delivery on a live map once your rider sets off.', icon: <TruckIcon /> },
]

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** The public front page, for first-time visitors who aren't signed in. */
export default function Landing() {
  const taking = orderableStations.length
  const samples = sampleStations.length

  return (
    <main className="page landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <h1 id="landing-title">Water refills from a station near you.</h1>
          <p>
            Avatar puts local water refill stations in one place. Choose a station, order
            5&#8209;gallon refills to your door, and follow your rider on the map until the jugs arrive.
          </p>
          <div className="landing-actions">
            <Link className="btn landing-btn-primary" to="/stations">Order water</Link>
          </div>
          <p className="landing-hero-login">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
        <div className="landing-hero-photo">
          <img
            src={jug}
            srcSet={`${jugSmall} 640w, ${jug} 1254w`}
            sizes="(min-width: 60rem) 28rem, 90vw"
            alt="A full 5-gallon refill jug"
            width="1254"
            height="1254"
            fetchPriority="high"
          />
          <Stamp state="delivered" size={112} land />
        </div>
      </section>

      <section className="landing-section" aria-labelledby="steps-title">
        <h2 id="steps-title">From empty jug to your door</h2>
        <ol className="card landing-steps" role="list">
          {STEPS.map((step) => (
            <li key={step.title}>
              <span className="landing-step-icon">{step.icon}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section landing-stations-section" aria-labelledby="stations-title">
        <div className="landing-section-heading">
          <h2 id="stations-title">Stations</h2>
          <p className="tabular">
            {plural(taking, 'station', 'stations')} taking orders
            {samples > 0 && <>, plus {plural(samples, 'sample listing', 'sample listings')}</>}
          </p>
          <Link className="btn-text" to="/stations">Search stations</Link>
        </div>
        <ul className="station-grid landing-stations" role="list">
          {stations.map((station) => (
            <li key={station.name}><StationCard station={station} /></li>
          ))}
        </ul>
      </section>

      <section className="landing-close" aria-labelledby="close-title">
        <h2 id="close-title">Order before the jug runs dry.</h2>
        <div className="landing-actions">
          <Link className="btn landing-btn-primary" to="/stations">Order water</Link>
          <Link className="btn landing-btn-secondary" to="/register">Create an account</Link>
        </div>
      </section>
    </main>
  )
}
