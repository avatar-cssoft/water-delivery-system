import { Link } from 'react-router-dom'
import Stamp from '../components/Stamp'

export default function NotFound() {
  return (
    <section className="page page-column">
      <div className="empty-state">
        <Stamp state="slot" size={96} />
        <h1>This page isn’t here</h1>
        <p>Check the address and try again.</p>
        <Link className="btn" to="/stations">Back to stations</Link>
      </div>
    </section>
  )
}
