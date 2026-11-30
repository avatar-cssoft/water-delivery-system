import { Link } from 'react-router-dom'
import DriverDeliveries from './DriverDeliveries'

export default function DriverDashboard() {
  return (
    <main>
      <header className="page-heading">
        <h1>Driver Dashboard</h1>
        <Link className="btn-text" to="/account">My profile</Link>
      </header>
      <DriverDeliveries />
    </main>
  )
}
