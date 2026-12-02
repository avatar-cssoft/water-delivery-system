import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useNavRole } from '../../components/useNavRole'
import './PlatformAdmin.css'

const navigation = [
  {
    label: 'Overview',
    path: '/admin',
    icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    available: true,
  },
  {
    label: 'Water Stations',
    path: '/admin/stations',
    icon: 'M4 10v10h16V10 M3 10l2-6h14l2 6 M10 20v-6h4v6 M3 10h18',
    available: false,
  },
  {
    label: 'Applications',
    path: '/admin/applications',
    icon: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 14l2 2 5-5',
    available: false,
  },
  {
    label: 'Customers',
    path: '/admin/customers',
    icon: 'M16 21v-2a6 6 0 0 0-12 0v2 M22 21v-2a5 5 0 0 0-4-5 M18 4a4 4 0 0 1 0 8 M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    available: false,
  },
  {
    label: 'Rider Pool',
    path: '/admin/riders',
    icon: 'M3 6h11v11H3z M14 10h4l3 4v3h-7 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    available: false,
  },
  {
    label: 'Orders',
    path: '/admin/orders',
    icon: 'M5 4h14v17H5z M9 2h6v4H9z M9 11h6 M9 15h6',
    available: true,
  },
  {
    label: 'Transactions',
    path: '/admin/transactions',
    icon: 'M3 5h18v14H3z M3 9h18 M6 15h4',
    available: false,
  },
  {
    label: 'Reports',
    path: '/admin/reports',
    icon: 'M3 3v18h18 M7 17v-5 M12 17V7 M17 17V4',
    available: false,
  },
]

function AdminIcon({ path }: { path: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

export default function PlatformAdminLayout() {
  const { role } = useNavRole()

  if (role === 'checking') {
    return <p>Checking administrator access...</p>
  }

  if (role === 'guest') {
    return <Navigate to="/login" replace />
  }

  if (role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return (
    <div className="platform-admin-layout">
      <aside className="platform-admin-sidebar">
        <div className="platform-admin-sidebar-heading">
          <span>Workspace</span>
          <h2>Platform Admin</h2>
          <p>Marketplace management</p>
        </div>

        <nav
          className="platform-admin-navigation"
          aria-label="Platform administration"
        >
          {navigation.map((item) =>
            item.available ? (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/admin'}
                className="platform-admin-nav-item"
              >
                <AdminIcon path={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ) : (
              <div
                key={item.path}
                className="platform-admin-nav-item is-unavailable"
                aria-disabled="true"
              >
                <AdminIcon path={item.icon} />
                <span>{item.label}</span>
                <small>Planned</small>
              </div>
            ),
          )}
        </nav>

        <div className="platform-admin-sidebar-footer">
          Avatar Administration
        </div>
      </aside>

      <div className="platform-admin-content">
        <Outlet />
      </div>
    </div>
  )
}