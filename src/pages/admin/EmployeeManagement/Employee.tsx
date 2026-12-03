import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../../lib/supabase'
import { Skeleton } from '../../../components/Feedback'
import StaffPage from '../../../components/StaffPage'

type Employee = {
  id: string
  first_name: string
  last_name: string
  middle_initial: string | null
  phone: string | null
  address: string | null
  role: string
  department: 'Management' | 'Delivery' | null
}

function Employee() {
  const navigate = useNavigate()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [redirect, setRedirect] = useState(false)

  useEffect(() => {
    let cancelled = false

    const loadEmployees = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        if (!cancelled) {
          setRedirect(true)
          setLoading(false)
        }

        return
      }

      const { data: profile, error: profileError } =
        await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

      if (profileError || profile?.role !== 'admin') {
        if (!cancelled) {
          setRedirect(true)
          setLoading(false)
        }

        return
      }

      const {
        data,
        error: employeesError,
      } = await supabase
        .from('profiles')
        .select(
          'id, first_name, last_name, middle_initial, phone, address, role, department',
        )
        .eq('role', 'employee')
        .order('last_name')

      if (employeesError) {
        console.error(employeesError)

        if (!cancelled) {
          setError('Could not load employees.')
          setLoading(false)
        }

        return
      }

      if (!cancelled) {
        setEmployees(data || [])
        setLoading(false)
      }
    }

    void loadEmployees()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (redirect) navigate('/', { replace: true })
  }, [redirect, navigate])

  const getFilteredEmployees = () => {
    const searchText = search.toLowerCase()

    return employees.filter((employee) => {
      const fullName =
        `${employee.first_name} ${employee.last_name}`.toLowerCase()

      const phone = (
        employee.phone || ''
      ).toLowerCase()

      const address = (
        employee.address || ''
      ).toLowerCase()

      const department = (
        employee.department || ''
      ).toLowerCase()

      return (
        fullName.includes(searchText) ||
        phone.includes(searchText) ||
        address.includes(searchText) ||
        department.includes(searchText)
      )
    })
  }

  const handleDelete = async (id: string) => {
    setConfirmDeleteId(null)

    const { error: deleteError } = await supabase
      .from('profiles')
      .delete()
      .eq('id', id)
      .eq('role', 'employee')

    if (deleteError) {
      console.error(deleteError)
      setError('Could not delete employee.')
      return
    }

    setEmployees((currentEmployees) =>
      currentEmployees.filter(
        (employee) => employee.id !== id,
      ),
    )
  }

  const filteredEmployees =
    getFilteredEmployees()

  if (loading) {
    return <StaffPage title="Employees"><Skeleton label="Loading employees..." rows={3} /></StaffPage>
  }

  return (
    <StaffPage
      title="Employees"
      description="Add, edit or remove staff and delivery riders."
      actions={
        <>
          <Link className="btn btn-secondary" to="/admin">
            Back to admin
          </Link>
          <Link className="btn" to="/admin/employees/add">
            Add employee
          </Link>
        </>
      }
    >
      {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}

      <div className="staff-filters">
      <input
        type="search"
        aria-label="Search employees"
        placeholder="Search employees..."
        value={search}
        onChange={(e) =>
          setSearch(e.target.value)
        }
      />
      </div>

      {filteredEmployees.length === 0 ? (
        <p>No employees found.</p>
      ) : (
        <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Address</th>
              <th>Department</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredEmployees.map(
              (employee) => (
                <tr key={employee.id}>
                  <td>
                    {employee.first_name}{' '}
                    {employee.middle_initial
                      ? `${employee.middle_initial}. `
                      : ''}
                    {employee.last_name}
                  </td>

                  <td>
                    {employee.phone || '—'}
                  </td>

                  <td>
                    {employee.address || '—'}
                  </td>

                  <td>
                    {employee.department || '—'}
                  </td>

                  <td>
                    {confirmDeleteId === employee.id ? (
                      <div className="confirm-inline" role="group" aria-label={`Delete ${employee.first_name} ${employee.last_name}`}>
                        <p>Delete {employee.first_name} {employee.last_name}? This cannot be undone.</p>
                        <button
                          type="button"
                          className="btn btn-danger-solid"
                          onClick={() => handleDelete(employee.id)}
                        >
                          Yes, delete
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Keep employee
                        </button>
                      </div>
                    ) : (
                      <div className="actions">
                        <Link className="btn btn-secondary" to={`/admin/employees/edit?id=${employee.id}`}>
                          Edit
                        </Link>
                        <button
                          type="button"
                          className="btn btn-secondary btn-danger"
                          onClick={() => setConfirmDeleteId(employee.id)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
        </div>
      )}
    </StaffPage>
  )
}

export default Employee