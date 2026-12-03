
import { Fragment, useEffect, useState } from 'react'
import { getCurrentUserRole } from '../../lib/api/auth'
import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'
import DeliveryMap from '../../components/DeliveryMap'
import PaymentReview from '../../components/PaymentReview'
import { deliveryPoint } from '../../lib/deliveryMap'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'
import StaffAddress from '../../components/StaffAddress'

type Profile = {
  id: string
  first_name: string | null
  last_name: string | null
  role: string | null
}

type Order = {
  id: number
  order_reference: string | null
  user_id: string
  order_date: string
  status: string
  total_amount: number
  delivery_address: string
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  delivery_instructions?: string | null
  created_at: string
  profiles: Profile | Profile[] | null
}

const statusOptions = [
  'pending',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
]

const staffRoles = ['employee', 'rider', 'admin']

function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  function getOrderReference(order: Order) {
    return order.order_reference || 'reference unavailable'
  }

  function getCustomerName(order: Order) {
    const profile = Array.isArray(order.profiles)
      ? order.profiles[0]
      : order.profiles

    if (!profile) {
      return 'Unknown customer'
    }

    const firstName = profile.first_name?.trim() ?? ''
    const lastName = profile.last_name?.trim() ?? ''
    const fullName = `${firstName} ${lastName}`.trim()

    return fullName || 'Unknown customer'
  }

  function formatDate(date: string) {
    if (!date) return '—'

    const parsedDate = new Date(date)

    return Number.isNaN(parsedDate.getTime())
      ? date
      : parsedDate.toLocaleString()
  }

  function formatStatus(status: string) {
    return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    )
  }

  const filteredOrders = orders.filter((order) => {
    const search = searchTerm.trim().toLowerCase()

    const matchesSearch =
      search === '' ||
      String(order.id).includes(search) ||
      getOrderReference(order).toLowerCase().includes(search) ||
      getCustomerName(order).toLowerCase().includes(search) ||
      order.delivery_address.toLowerCase().includes(search) ||
      formatStatus(order.status).toLowerCase().includes(search)

    const matchesStatus =
      statusFilter === 'all' || order.status === statusFilter

    return matchesSearch && matchesStatus
  })

  useEffect(() => {
    let cancelled = false

    async function checkStaff() {
      try {
        const role = await getCurrentUserRole()

        if (cancelled) return

        if (!role) {
          window.location.href = appPath('/login')
          return
        }

        if (!staffRoles.includes(role)) {
          window.location.href = appPath('/')
          return
        }

        await loadOrders()
      } catch (err) {
        console.error('Could not check staff role:', err)

        if (!cancelled) {
          window.location.href = appPath('/')
        }
      }
    }

    void checkStaff()

    return () => {
      cancelled = true
    }
  }, [])

  async function loadOrders() {
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const { data, error: queryError } = await supabase
        .from('orders')
        .select(`
          id,
          order_reference,
          user_id,
          order_date,
          status,
          total_amount,
          delivery_address,
          delivery_latitude,
          delivery_longitude,
          delivery_instructions,
          created_at,
          profiles (
            id,
            first_name,
            last_name,
            role
          )
        `)
        .order('created_at', { ascending: false })


      if (queryError) {
        setError(`Could not load orders: ${queryError.message}`)
        setOrders([])
        return
      }

      setOrders((data ?? []) as unknown as Order[])
    } catch (err) {
      console.error('Unexpected error loading orders:', err)
      setError('An unexpected error occurred while loading orders.')
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  async function updateStatus(order: Order, newStatus: string) {
    setUpdatingId(order.id)
    setError('')
    setMessage('')

    try {
      const { data, error: updateError } = await supabase
        .from('orders')
        .update({ status: newStatus })
        .eq('id', order.id)
        .select('id, status')
        .maybeSingle()

      if (updateError) {
        setError(
          `Failed to update order ${getOrderReference(order)}: ${updateError.message}`,
        )
        return
      }

      if (!data) {
        setError(
          `Order ${getOrderReference(order)} was not updated. Check your Supabase UPDATE policy and permissions.`,
        )
        return
      }

      setOrders((currentOrders) =>
        currentOrders.map((currentOrder) =>
          currentOrder.id === order.id
            ? { ...currentOrder, status: data.status }
            : currentOrder,
        ),
      )

      setMessage(
        `Order ${getOrderReference(order)} status updated successfully.`,
      )
    } catch (err) {
      console.error('Unexpected status update error:', err)
      setError(
        `An unexpected error occurred updating order ${getOrderReference(order)}.`,
      )
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <StaffPage
      title="Orders"
      description="View customer orders and update their delivery status."
      actions={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              window.location.href = appPath('/employee')
            }}
          >
            Back to dashboard
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => void loadOrders()}
            disabled={loading || updatingId !== null}
          >
            {loading ? 'Loading...' : 'Refresh orders'}
          </button>
        </>
      }
    >
      {error && (
        <div className="notice notice-error">
          <p role="alert">{error}</p>
        </div>
      )}

      {message && (
        <div className="notice notice-success">
          <p role="status">{message}</p>
        </div>
      )}

      <div className="staff-filters">
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Search reference, customer, address, or status..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
        />

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">All statuses</option>

          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Skeleton label="Loading orders..." rows={3} />
      ) : filteredOrders.length === 0 ? (
        <p>
          {searchTerm || statusFilter !== 'all'
            ? 'No matching orders found.'
            : 'No orders found.'}
        </p>
      ) : (
        <>
          <p>
            Showing <strong className="num">{filteredOrders.length}</strong> of{' '}
            <strong className="num">{orders.length}</strong> orders.
          </p>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Delivery address</th>
                  <th scope="col">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => {
                  const options = statusOptions.includes(order.status)
                    ? statusOptions
                    : [order.status, ...statusOptions]

                  const point = deliveryPoint(order)
                  const hasDetails = Boolean(order.delivery_instructions) || Boolean(point)
                  const open = expandedId === order.id
                  const detailId = `order-detail-${order.id}`

                  return (
                    <Fragment key={order.id}>
                      <tr>
                        <td>
                          <span className="cell-main num">{getOrderReference(order)}</span>
                          <span className="cell-sub">{formatDate(order.order_date)}</span>
                        </td>

                        <td>{getCustomerName(order)}</td>

                        <td>
                          <StaffAddress address={order.delivery_address} />
                        </td>

                        <td>
                          <span className="num">₱{Number(order.total_amount).toFixed(2)}</span>
                          <PaymentReview orderId={order.id} />
                        </td>

                        <td>
                          <select
                            aria-label={`Status for order ${getOrderReference(order)}`}
                            value={order.status}
                            disabled={updatingId !== null}
                            onChange={(event) =>
                              void updateStatus(order, event.target.value)
                            }
                          >
                            {options.map((status) => (
                              <option key={status} value={status}>
                                {formatStatus(status)}
                              </option>
                            ))}
                          </select>

                          {updatingId === order.id && (
                            <span className="staff-saving" role="status"> Saving...</span>
                          )}
                        </td>

                        <td>
                          {hasDetails ? (
                            <button
                              type="button"
                              className="btn btn-secondary"
                              aria-expanded={open}
                              aria-controls={detailId}
                              aria-label={`${open ? 'Hide' : 'Show'} details for order ${getOrderReference(order)}`}
                              onClick={() => setExpandedId(open ? null : order.id)}
                            >
                              {open ? 'Hide' : 'Details'}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>

                      {open && hasDetails && (
                        <tr id={detailId} className="row-detail">
                          <td colSpan={6}>
                            {order.delivery_instructions && (
                              <p>
                                <strong>Delivery notes:</strong> {order.delivery_instructions}
                              </p>
                            )}

                            {point && (
                              <DeliveryMap
                                markers={[{ ...point, label: 'Drop-off' }]}
                              />
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </StaffPage>
  )
}

export default Orders
