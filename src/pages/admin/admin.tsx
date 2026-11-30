import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { getCurrentUserRole } from '../../lib/api/auth'
import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'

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
    <main>
      <h1>Admin Dashboard</h1>
      <p>Welcome, {name}!</p>
      <nav className="staff-tools" aria-label="Admin tools">
        <Link to="/admin/orders">Orders</Link>
        <Link to="/admin/products">Products</Link>
        <Link to="/admin/employees">Employees</Link>
      </nav>
    </main>
  )
}

export default Admin