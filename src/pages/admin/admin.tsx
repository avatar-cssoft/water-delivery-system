import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { getCurrentUserRole } from '../../lib/api/auth'
import { supabase } from '../../lib/supabase'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'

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
    <StaffPage title="Admin dashboard" description={`Welcome, ${name}.`}>
      <nav className="staff-tools" aria-label="Admin tools">
        <Link to="/admin/orders">Orders</Link>
        <Link to="/admin/products">Products</Link>
        <Link to="/admin/employees">Employees</Link>
      </nav>
    </StaffPage>
  )
}

export default Admin