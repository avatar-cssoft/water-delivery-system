import { Link } from 'react-router-dom'
import StaffPage from '../../components/StaffPage'
import DriverDeliveries from './DriverDeliveries'

export default function DriverDashboard() {
  return (
    <StaffPage
      title="Driver dashboard"
      description="Your assigned deliveries for today."
      actions={<Link className="btn btn-secondary" to="/account">My account</Link>}
    >
      <DriverDeliveries />
    </StaffPage>
  )
}
