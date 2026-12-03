import { Link } from 'react-router-dom'
import { primaryStation } from '../lib/stations'

// The Data Protection Officer's name and email come from VITE_DPO_CONTACT (see .env.example).
// While it is unset, the notice points readers to the station instead of showing a placeholder.
const DPO_CONTACT = import.meta.env.VITE_DPO_CONTACT?.trim() || undefined

export default function Privacy() {
  return (
    <main className="page page-narrow privacy-page stack">
      <h1>Privacy notice</h1>
      <p>
        This explains what personal information Avatar collects when you order water, why, who
        sees it and how long it is kept. It follows the Data Privacy Act of 2012 (RA 10173).
      </p>

      <section className="stack" aria-labelledby="privacy-collect">
        <h2 id="privacy-collect">What we collect</h2>
        <ul>
          <li>Your name, mobile number and email address.</li>
          <li>Your delivery addresses, barangay, landmark and, if you choose to set one, a map pin.</li>
          <li>Your orders, what you paid with and, for GCash, Maya or bank transfer, the reference number and any receipt screenshot you upload.</li>
          <li>While a rider is on the way, the rider’s location, which you can see on your order.</li>
        </ul>
      </section>

      <section className="stack" aria-labelledby="privacy-why">
        <h2 id="privacy-why">Why we use it</h2>
        <ul>
          <li>To take and deliver your order, and to contact you about it.</li>
          <li>To confirm your payment.</li>
          <li>To keep your account secure.</li>
          <li>To send promotions by text message, only if you tick the separate box for it. You can untick it any time in your account.</li>
        </ul>
      </section>

      <section className="stack" aria-labelledby="privacy-who">
        <h2 id="privacy-who">Who sees it</h2>
        <ul>
          <li>Station staff see your orders, name, number and address so they can prepare and confirm them.</li>
          <li>Riders see only the first name, address, landmark and order details for deliveries assigned to them, and call you through the station’s line rather than a personal number.</li>
          <li>Other customers never see your information.</li>
          <li>Our hosting and database provider, Supabase, stores the data for us.</li>
        </ul>
      </section>

      <section className="stack" aria-labelledby="privacy-keep">
        <h2 id="privacy-keep">How long we keep it</h2>
        <ul>
          <li>Account and order details are kept while your account is open, then deleted after you ask us to close it, except what the law or an open dispute requires us to keep.</li>
          <li>Rider location is cleared when a delivery ends.</li>
          <li>Receipt screenshots are kept only while the payment is being checked and a short time after, then deleted.</li>
        </ul>
      </section>

      <section className="stack" aria-labelledby="privacy-rights">
        <h2 id="privacy-rights">Your rights</h2>
        <p>
          You can see and correct your information, download a copy, object to or withdraw
          consent for marketing, and ask us to delete your account. Most of this is in{' '}
          <Link to="/account">My account</Link>.
        </p>
      </section>

      <section className="stack" aria-labelledby="privacy-contact">
        <h2 id="privacy-contact">{DPO_CONTACT ? 'Contact the Data Protection Officer' : 'Questions about your data'}</h2>
        {DPO_CONTACT ? (
          <p>{DPO_CONTACT}</p>
        ) : (
          <p>
            To ask about your information or use any of these rights, contact the station
            {primaryStation.phone ? <> at <a href={`tel:${primaryStation.phone}`}>{primaryStation.phone}</a></> : ''}.
          </p>
        )}
        <p>
          If you believe your data was misused, you may also complain to the National Privacy
          Commission.
        </p>
      </section>
    </main>
  )
}
