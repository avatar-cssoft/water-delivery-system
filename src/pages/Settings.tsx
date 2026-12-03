import { Link } from 'react-router-dom'
import { useNavRole } from '../components/useNavRole'

export default function Settings() {
  const { role } = useNavRole()
  const signedIn = role !== 'guest' && role !== 'checking'

  return (
    <main className="page page-narrow settings-page stack">
      <div>
        <h1>Settings</h1>
        <p>Adjust your preferences for a more comfortable experience.</p>
      </div>
      <nav className="stack" aria-label="Settings">
        {signedIn && (
          <div className="settings-group">
            <h2>Your account</h2>
            <div className="settings-list">
              <Link className="settings-action" to="/account/change-password">
                Change password
              </Link>
              <Link className="settings-action" to="/account/address-logbook">
                Address logbook
              </Link>
            </div>
          </div>
        )}
        <div className="settings-group">
          <h2>Display</h2>
          <div className="settings-list">
            <Link className="settings-action" to="/accessibility">
              Accessibility
            </Link>
          </div>
        </div>
        <div className="settings-group">
          <h2>Help and privacy</h2>
          <div className="settings-list">
            <Link className="settings-action" to="/help">
              Help
            </Link>
            <Link className="settings-action" to="/privacy">
              Privacy notice
            </Link>
          </div>
        </div>
      </nav>
    </main>
  )
}
