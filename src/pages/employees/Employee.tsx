import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'

type Employee = {
  first_name: string
  last_name: string
  department: 'Management' | 'Delivery' | null
}

function EmployeeHome() {
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const getEmployee = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        window.location.href = appPath('/login')
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('first_name, last_name, department')
        .eq('id', user.id)
        .eq('role', 'employee')
        .single()

      if (error || !data) {
        window.location.href = appPath('/')
        return
      }

      setEmployee(data)
      setLoading(false)
    }

    getEmployee()
  }, [])

  if (loading) {
    return <main className="page"><Skeleton label="Loading..." rows={2} /></main>
  }

  if (!employee) {
    return <main className="page"><div className="notice notice-error"><p role="alert">Employee not found.</p></div></main>
  }

  return (
    <StaffPage
      title="Employee dashboard"
      description="Manage customer orders and deliveries here."
    >
      <Link className="btn" to="/employee/orders">View orders</Link>
    </StaffPage>
  )
}

export default EmployeeHome