import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../../../lib/supabase'
import { Skeleton } from '../../../components/Feedback'
import StaffPage from '../../../components/StaffPage'

type Employee = {
  id: string
  first_name: string
  last_name: string
  middle_initial: string
  phone: string
  address: string
  department: 'Management' | 'Delivery' | null
}

function EditEmployee() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [redirect, setRedirect] = useState(false)

  const employeeId = searchParams.get('id')

  useEffect(() => {
    if (!employeeId) {
      return
    }

    let cancelled = false

    const loadEmployee = async () => {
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

      const { data: adminProfile, error: adminError } =
        await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

      if (adminError || adminProfile?.role !== 'admin') {
        if (!cancelled) {
          setRedirect(true)
          setLoading(false)
        }

        return
      }

      const { data, error: employeeError } =
        await supabase
          .from('profiles')
          .select(
            'id, first_name, last_name, middle_initial, phone, address, department',
          )
          .eq('id', employeeId)
          .eq('role', 'employee')
          .single()

      if (employeeError || !data) {
        if (!cancelled) {
          setError('Employee not found.')
          setLoading(false)
        }

        return
      }

      if (!cancelled) {
        setEmployee(data)
        setLoading(false)
      }
    }

    void loadEmployee()

    return () => {
      cancelled = true
    }
  }, [employeeId])

  useEffect(() => {
    if (redirect) {
      navigate('/', { replace: true })
    }
  }, [redirect, navigate])

  const capitalizeWords = (value: string) => {
    return value
      .toLowerCase()
      .split(' ')
      .map((word) => {
        if (!word) {
          return ''
        }

        return (
          word.charAt(0).toUpperCase() +
          word.slice(1)
        )
      })
      .join(' ')
  }

  const handleChange = (
    field: keyof Employee,
    value: string,
  ) => {
    if (!employee) {
      return
    }

    setEmployee({
      ...employee,
      [field]: value,
    })
  }

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault()

    if (!employee) {
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        first_name: capitalizeWords(
          employee.first_name.trim(),
        ),
        last_name: capitalizeWords(
          employee.last_name.trim(),
        ),
        middle_initial: employee.middle_initial
          .trim()
          .toUpperCase(),
        phone: employee.phone.trim(),
        address: employee.address.trim(),
        department: employee.department,
      })
      .eq('id', employee.id)
      .eq('role', 'employee')

    setSaving(false)

    if (updateError) {
      console.error(updateError)
      setError('Could not update employee.')
      return
    }

    setMessage('Employee updated successfully.')

    setTimeout(() => {
      navigate('/admin/employees')
    }, 1000)
  }

  if (!employeeId) {
    return <StaffPage title="Edit employee" narrow><div className="notice notice-error"><p role="alert">Employee ID is missing.</p></div></StaffPage>
  }

  if (loading) {
    return <StaffPage title="Edit employee" narrow><Skeleton label="Loading employee..." rows={3} /></StaffPage>
  }

  if (!employee) {
    return (
      <StaffPage title="Edit employee" narrow>
        <div className="notice notice-error"><p role="alert">{error || 'Employee not found.'}</p></div>
      </StaffPage>
    )
  }

  return (
    <StaffPage title="Edit employee" narrow>
      {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}

      {message && <div className="notice notice-success"><p role="status">{message}</p></div>}

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="first_name">
            First name
          </label>

          <input
            id="first_name"
            type="text"
            value={employee.first_name}
            onChange={(e) =>
              handleChange(
                'first_name',
                e.target.value,
              )
            }
            required
          />
        </div>

        <div>
          <label htmlFor="last_name">
            Last name
          </label>

          <input
            id="last_name"
            type="text"
            value={employee.last_name}
            onChange={(e) =>
              handleChange(
                'last_name',
                e.target.value,
              )
            }
            required
          />
        </div>

        <div>
          <label htmlFor="middle_initial">
            Middle initial
          </label>

          <input
            id="middle_initial"
            type="text"
            maxLength={1}
            value={employee.middle_initial}
            onChange={(e) =>
              handleChange(
                'middle_initial',
                e.target.value,
              )
            }
          />
        </div>

        <div>
          <label htmlFor="phone">
            Phone
          </label>

          <input
            id="phone"
            type="text"
            value={employee.phone}
            onChange={(e) =>
              handleChange(
                'phone',
                e.target.value,
              )
            }
            required
          />
        </div>

        <div>
          <label htmlFor="address">
            Address
          </label>

          <input
            id="address"
            type="text"
            value={employee.address}
            onChange={(e) =>
              handleChange(
                'address',
                e.target.value,
              )
            }
            required
          />
        </div>

        <div>
          <label htmlFor="department">
            Department
          </label>

          <select
            id="department"
            value={employee.department || ''}
            onChange={(e) =>
              handleChange(
                'department',
                e.target.value,
              )
            }
            required
          >
            <option value="">
              Select department
            </option>

            <option value="Management">
              Management
            </option>

            <option value="Delivery">
              Delivery
            </option>
          </select>
        </div>


        <div className="actions">
        <button
          type="submit"
          className="btn"
          disabled={saving}
        >
          {saving
            ? 'Saving...'
            : 'Save changes'}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            navigate('/admin/employees')
          }}
        >
          Cancel
        </button>
        </div>
      </form>
    </StaffPage>
  )
}

export default EditEmployee