import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { getCurrentUserRole } from '../../lib/api/auth'
import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'
import './AdminDashboard.css'

function Admin() {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const role = await getCurrentUserRole()

        if (role === null) {
          window.location.href = appPath('/login')
          return
        }

        if (role !== 'admin') {
          window.location.href = appPath('/')
          return
        }

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          window.location.href = appPath('/')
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
  }, [])

  if (loading) {
    return <p>Checking admin access...</p>
  }

  if (error) {
    return (
      <div>
        <h1>Admin</h1>

        <p>{error}</p>

        <button
          type="button"
          onClick={() => {
            window.location.href = appPath('/login')
          }}
        >
          Back to Login
        </button>
      </div>
    )
  }

  return (
    <main className="admin-dashboard">
      <section className="admin-welcome">
        <span className="admin-eyebrow">Administration</span>

        <h1>Admin Dashboard</h1>

        <p className="admin-greeting">
          Welcome back, {name}!
        </p>

        <p className="admin-description">
          Manage your water delivery operations in one place.
        </p>
      </section>

      <section className="admin-management">
        <div className="admin-section-heading">
          <h2>Management</h2>
          <p>Choose an area to manage.</p>
        </div>

        <nav className="admin-tools-grid" aria-label="Admin tools">

          {/* Orders */}
          <Link to="/admin/orders" className="admin-tool-card">
            <div className="admin-tool-icon">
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
                <rect x="5" y="4" width="14" height="18" rx="2" />
                <rect x="9" y="2" width="6" height="4" rx="1" />
                <path d="M9 11h6M9 15h6M9 19h4" />
              </svg>
            </div>

            <h3>Orders</h3>

            <p>
              Manage customer orders and monitor delivery status.
            </p>

            <div className="admin-tool-action">
              <span>Manage orders</span>
              <span aria-hidden="true">→</span>
            </div>
          </Link>

          {/* Products */}
          <Link to="/admin/products" className="admin-tool-card">
            <div className="admin-tool-icon">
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
                <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                <path d="M3 8v8l9 5 9-5V8M12 13v8M7.5 5.5l9 5" />
              </svg>
            </div>

            <h3>Products</h3>

            <p>
              Manage product listings, pricing and inventory.
            </p>

            <div className="admin-tool-action">
              <span>Manage products</span>
              <span aria-hidden="true">→</span>
            </div>
          </Link>

          {/* Employees */}
          <Link to="/admin/employees" className="admin-tool-card">
            <div className="admin-tool-icon">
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
                <circle cx="9" cy="8" r="3" />
                <path d="M3 21v-2a6 6 0 0 1 12 0v2" />
                <path d="M16 5a3 3 0 0 1 0 6M17 15a5 5 0 0 1 4 5v1" />
              </svg>
            </div>

            <h3>Employees</h3>

            <p>
              Manage employee accounts and department assignments.
            </p>

            <div className="admin-tool-action">
              <span>Manage employees</span>
              <span aria-hidden="true">→</span>
            </div>
          </Link>

        </nav>
      </section>
    </main>
  )
}

export default Admin