import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { getCurrentUserRole } from '../../lib/api/auth'
import { supabase } from '../../lib/supabase'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'
import './AdminDashboard.css'

const dashboardIcons = {
  stations: 'M4 10v10h16V10 M3 10l2-6h14l2 6 M10 20v-6h4v6 M3 10h18',
  applications: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 14l2 2 5-5',
  customers: 'M16 21v-2a6 6 0 0 0-12 0v2 M22 21v-2a5 5 0 0 0-4-5 M18 4a4 4 0 0 1 0 8 M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  riders: 'M3 6h11v11H3z M14 10h4l3 4v3h-7 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  orders: 'M5 4h14v17H5z M9 2h6v4H9z M9 11h6 M9 15h6',
  transactions: 'M3 5h18v14H3z M3 9h18 M6 15h4',
  reports: 'M3 3v18h18 M7 17v-5 M12 17V7 M17 17V4',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
}

const platformStatistics = [
  {
    label: 'Registered stations',
    icon: dashboardIcons.stations,
  },
  {
    label: 'Total customers',
    icon: dashboardIcons.customers,
  },
  {
    label: 'Active orders',
    icon: dashboardIcons.orders,
  },
  {
    label: 'Available platform riders',
    icon: dashboardIcons.riders,
  },
]

const managementModules = [
  {
    title: 'Water Stations',
    description: 'Manage registered water refilling stations and their platform status.',
    path: '/admin/stations',
    icon: dashboardIcons.stations,
    available: false,
  },
  {
    title: 'Applications',
    description: 'Review station owner and platform rider applications.',
    path: '/admin/applications',
    icon: dashboardIcons.applications,
    available: false,
  },
  {
    title: 'Customers',
    description: 'Manage customer accounts and monitor account activity.',
    path: '/admin/customers',
    icon: dashboardIcons.customers,
    available: false,
  },
  {
    title: 'Rider Pool',
    description: 'Manage platform riders and monitor delivery availability.',
    path: '/admin/riders',
    icon: dashboardIcons.riders,
    available: false,
  },
  {
    title: 'Orders',
    description: 'Manage customer orders and monitor delivery status.',
    path: '/admin/orders',
    icon: dashboardIcons.orders,
    available: true,
  },
  {
    title: 'Transactions',
    description: 'Monitor marketplace payments and financial transactions.',
    path: '/admin/transactions',
    icon: dashboardIcons.transactions,
    available: false,
  },
  {
    title: 'Reports',
    description: 'Review marketplace performance and operational reports.',
    path: '/admin/reports',
    icon: dashboardIcons.reports,
    available: false,
  },
]

function DashboardIcon({ path }: { path: string }) {
  return (
    <svg
      width="26"
      height="26"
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

function Admin() {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [denied, setDenied] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const role = await getCurrentUserRole()

        if (role === null) {
          navigate('/login', { replace: true })
          return
        }

        if (role !== 'admin') {
          setDenied(true)
          return
        }

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          navigate('/login', { replace: true })
          return
        }

        const {
          data,
          error: profileError,
        } = await supabase
          .from('profiles')
          .select('first_name, last_name')
          .eq('id', user.id)
          .single()

        if (profileError || !data) {
          setError('Could not load your profile.')
          return
        }

        setName(`${data.first_name} ${data.last_name}`)
      } catch (err: unknown) {
        console.error(err)

        setError(
          err instanceof Error
            ? err.message
            : 'Could not verify admin access.',
        )
      } finally {
        setLoading(false)
      }
    }

    checkAdmin()
  }, [navigate])

  if (loading) {
    return <main className="page"><Skeleton label="Checking admin access..." rows={2} /></main>
  }

  if (denied) {
    return (
      <StaffPage title="Admin dashboard" narrow>
        <div className="notice notice-attention">
          <p role="alert">This page is for station admins, and your account doesn’t have admin access. If you should have it, ask an admin to update your account.</p>
        </div>
        <Link className="btn" to="/">Go to home</Link>
      </StaffPage>
    )
  }

  if (error) {
    return (
      <StaffPage title="Admin dashboard" narrow>
        <div className="notice notice-error"><p role="alert">{error}</p></div>

        <Link className="btn" to="/login">Back to login</Link>
      </StaffPage>
    )
  }

  return (
    <main className="admin-dashboard">

      {/* Welcome banner */}
      <section className="admin-welcome">
        <span className="admin-eyebrow">Administration</span>

        <h1>Platform Overview</h1>

        <p className="admin-greeting">
          Welcome back, {name}!
        </p>

        <p className="admin-description">
          Monitor and manage the Avatar marketplace in one place.
        </p>
      </section>

      {/* Platform statistics */}
      <section
        className="admin-statistics"
        aria-labelledby="platform-statistics-heading"
      >
        <div className="admin-section-heading">
          <h2 id="platform-statistics-heading">
            Platform Statistics
          </h2>

          <p>
            An overview of marketplace operations.
          </p>
        </div>

        <div className="admin-statistics-grid">
          {platformStatistics.map((statistic) => (
            <article
              key={statistic.label}
              className="admin-stat-card"
            >
              <div className="admin-stat-icon">
                <DashboardIcon path={statistic.icon} />
              </div>

              <h3>{statistic.label}</h3>

              <p className="admin-stat-value">
                &mdash;
              </p>

              <p className="admin-stat-description">
                Data not connected
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Marketplace management */}
      <section
        className="admin-management"
        aria-labelledby="marketplace-management-heading"
      >
        <div className="admin-section-heading">
          <h2 id="marketplace-management-heading">
            Marketplace Management
          </h2>

          <p>
            Manage the different areas of the Avatar platform.
          </p>
        </div>

        <div className="admin-tools-grid">
          {managementModules.map((module) => {
            const cardContent = (
              <>
                <div className="admin-tool-icon">
                  <DashboardIcon path={module.icon} />
                </div>

                <h3>{module.title}</h3>

                <p>{module.description}</p>

                <div className="admin-tool-action">
                  {module.available ? (
                    <>
                      <span>Manage {module.title.toLowerCase()}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </>
                  ) : (
                    <span className="admin-module-status">
                      Planned
                    </span>
                  )}
                </div>
              </>
            )

            return module.available ? (
              <Link
                key={module.path}
                to={module.path}
                className="admin-tool-card"
              >
                {cardContent}
              </Link>
            ) : (
              <article
                key={module.path}
                className="admin-tool-card is-planned"
              >
                {cardContent}
              </article>
            )
          })}
        </div>
      </section>

      {/* Recent platform activity */}
      <section
        className="admin-activity"
        aria-labelledby="platform-activity-heading"
      >
        <div className="admin-section-heading">
          <h2 id="platform-activity-heading">
            Recent Platform Activity
          </h2>

          <p>
            Monitor important events across the marketplace.
          </p>
        </div>

        <div className="admin-activity-card">
          <div className="admin-activity-icon">
            <DashboardIcon path={dashboardIcons.activity} />
          </div>

          <h3>Activity data is not yet connected</h3>

          <p>
            Platform events will appear here once activity
            tracking is implemented.
          </p>
        </div>
      </section>

    </main>
  )
}

export default Admin