import {
  Fragment,
  useEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { isMissingFunction } from '../../lib/supabaseErrors'
import { isActiveStatus } from '../../lib/api/marketplace'
import DispatchMap from '../../components/DispatchMap'
import PaymentReview from '../../components/PaymentReview'
import { Skeleton } from '../../components/Feedback'
import StaffPage from '../../components/StaffPage'
import StaffAddress from '../../components/StaffAddress'

type DeliveryEmployee = {
  id: string
  first_name: string
  last_name: string
  middle_initial: string | null
}

type Order = {
  id: number
  user_id: string
  order_date: string | null
  status: string
  total_amount: number
  delivery_address: string
  delivery_latitude?: number | null
  delivery_longitude?: number | null
  delivery_instructions?: string | null
  customer_phone?: string | null
  customer_name?: string
}

type CustomerProfile = {
  id: string
  phone: string | null
  first_name?: string | null
  last_name?: string | null
}

type DeliveryAssignment = {
  id: number
  order_id: number
  employee_id: string | null
  status: string
}

type PageState = 'loading' | 'ready' | 'login' | 'denied'

type PickerPosition = {
  top: number
  left: number
}

const NO_RIDER = '__none__'
const PICKER_WIDTH = 300

const PAGE_SIZE = 25

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const ORDER_STATUSES = [
  'pending',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
]

function getPickerPosition(anchor: HTMLElement): PickerPosition {
  const bounds = anchor.getBoundingClientRect()
  const rightPosition = bounds.right + 8

  const left = Math.min(
    rightPosition,
    Math.max(8, window.innerWidth - PICKER_WIDTH - 8),
  )

  const top = Math.min(Math.max(8, bounds.top), window.innerHeight - 8)

  return { top, left }
}

function getRiderDisplayName(employee: DeliveryEmployee) {
  const firstInitial = employee.first_name.trim().charAt(0).toUpperCase()
  const middleInitial = employee.middle_initial?.trim().charAt(0).toUpperCase()

  const nameParts = [
    employee.last_name.trim(),
    `${firstInitial}.`,
    middleInitial ? `${middleInitial}.` : '',
  ].filter(Boolean)

  return `${nameParts[0]}, ${nameParts.slice(1).join(' ')}`
}

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([])
  const [employees, setEmployees] = useState<DeliveryEmployee[]>([])

  const [assignments, setAssignments] = useState<
    Record<number, DeliveryAssignment>
  >({})

  const [selectedRiders, setSelectedRiders] = useState<Record<number, string>>(
    {},
  )

  const [openAssignmentOrderId, setOpenAssignmentOrderId] = useState<
    number | null
  >(null)

  const [pickerAnchor, setPickerAnchor] = useState<HTMLElement | null>(null)
  const [pickerPosition, setPickerPosition] = useState<PickerPosition | null>(
    null,
  )

  const [riderSearch, setRiderSearch] = useState('')
  const [visibleRiderCount, setVisibleRiderCount] = useState(5)

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [mapOpen, setMapOpen] = useState(false)

  const pickerRef = useRef<HTMLDivElement>(null)

  const [state, setState] = useState<PageState>('loading')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null)
  const [deletingOrderId, setDeletingOrderId] = useState<number | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  // Search narrows the list; the status tabs count what the search leaves.
  const search = searchTerm.trim().toLowerCase()
  const searchedOrders = orders.filter(
    (order) =>
      search === '' ||
      String(order.id).includes(search) ||
      (order.delivery_address ?? '').toLowerCase().includes(search) ||
      (order.customer_phone ?? '').toLowerCase().includes(search) ||
      (order.customer_name ?? '').toLowerCase().includes(search),
  )

  const statusCounts: Record<string, number> = { all: searchedOrders.length }
  for (const order of searchedOrders) {
    statusCounts[order.status] = (statusCounts[order.status] ?? 0) + 1
  }

  const filteredOrders =
    statusFilter === 'all'
      ? searchedOrders
      : searchedOrders.filter((order) => order.status === statusFilter)

  const visibleOrders = filteredOrders.slice(0, visibleCount)

  // One active order per rider for now: a rider already assigned to an order that is
  // still pending, being prepared or out for delivery can't take another one.
  const orderStatusById = new Map(orders.map((order) => [order.id, order.status]))
  const busyRiders = new Map<string, number>()
  for (const assignment of Object.values(assignments)) {
    if (assignment.employee_id && isActiveStatus(orderStatusById.get(assignment.order_id))) {
      busyRiders.set(assignment.employee_id, assignment.order_id)
    }
  }
  /** The other order this rider is already on, if any. */
  const riderBusyElsewhere = (riderId: string, orderId: number) => {
    const busyOn = busyRiders.get(riderId)
    return busyOn !== undefined && busyOn !== orderId ? busyOn : null
  }

  // Close the rider picker when clicking outside or scrolling.
  useEffect(() => {
    if (openAssignmentOrderId === null || !pickerAnchor) return

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      ) {
        setOpenAssignmentOrderId(null)
        setPickerAnchor(null)
      }
    }

    const closeOnOutsideScroll = (event: Event) => {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      ) {
        setOpenAssignmentOrderId(null)
        setPickerAnchor(null)
      }
    }

    const updatePosition = () => {
      setPickerPosition(getPickerPosition(pickerAnchor))
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('scroll', closeOnOutsideScroll, true)
    window.addEventListener('resize', updatePosition)

    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('scroll', closeOnOutsideScroll, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [openAssignmentOrderId, pickerAnchor])

  // Load orders, employees, assignments, and customer information.
  useEffect(() => {
    let cancelled = false

    async function loadOrdersAndRiders() {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError) throw userError

        if (!user) {
          if (!cancelled) setState('login')
          return
        }

        const { data: adminProfile, error: adminError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        if (adminError) throw adminError

        if (adminProfile?.role !== 'admin') {
          if (!cancelled) setState('denied')
          return
        }

        const [ordersResult, employeesResult, deliveriesResult] =
          await Promise.all([
            supabase
              .from('orders')
              .select(
                'id, user_id, order_date, status, total_amount, delivery_address, delivery_latitude, delivery_longitude, delivery_instructions',
              )
              .order('created_at', { ascending: false }),

            supabase
              .from('profiles')
              .select('id, first_name, last_name, middle_initial')
              .eq('role', 'employee')
              .eq('department', 'Delivery')
              .order('last_name'),

            supabase
              .from('deliveries')
              .select('id, order_id, employee_id, status')
              .order('created_at'),
          ])

        if (ordersResult.error) throw ordersResult.error
        if (employeesResult.error) throw employeesResult.error
        if (deliveriesResult.error) throw deliveriesResult.error

        const orderRows = (ordersResult.data ?? []) as Order[]

        const customerIds = [
          ...new Set(orderRows.map((order) => order.user_id)),
        ]

        let customerProfiles: CustomerProfile[] = []

        if (customerIds.length > 0) {
          const { data: customerData, error: customerError } = await supabase
            .from('profiles')
            .select('id, phone, first_name, last_name')
            .in('id', customerIds)

          if (customerError) throw customerError

          customerProfiles = (customerData ?? []) as CustomerProfile[]
        }

        if (!cancelled) {
          const currentAssignments: Record<number, DeliveryAssignment> = {}

          for (const assignment of deliveriesResult.data ?? []) {
            currentAssignments[assignment.order_id] = assignment
          }

          const customerById = new Map(
            customerProfiles.map((profile) => [
              profile.id,
              {
                phone: profile.phone,
                name: `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim(),
              },
            ]),
          )

          setOrders(
            orderRows.map((order) => ({
              ...order,
              customer_phone: customerById.get(order.user_id)?.phone,
              customer_name: customerById.get(order.user_id)?.name,
            })),
          )

          setEmployees(employeesResult.data ?? [])
          setAssignments(currentAssignments)

          setSelectedRiders(
            Object.fromEntries(
              Object.entries(currentAssignments).map(
                ([orderId, assignment]) => [
                  orderId,
                  assignment.employee_id ?? NO_RIDER,
                ],
              ),
            ),
          )

          setState('ready')
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Could not load orders and delivery employees.',
          )

          setState('ready')
        }
      }
    }

    void loadOrdersAndRiders()

    return () => {
      cancelled = true
    }
  }, [])

  // Assign, reassign, or unassign a rider.
  async function assignOrder(
    orderId: number,
    selection = selectedRiders[orderId],
  ) {
    if (!selection) {
      setError('Select a rider before assigning this order.')
      return
    }

    const employeeId = selection === NO_RIDER ? null : selection
    const currentAssignment = assignments[orderId]

    const busyOn = employeeId ? riderBusyElsewhere(employeeId, orderId) : null
    if (busyOn !== null) {
      setError(`That rider is already on order #${busyOn}. Choose a free rider, or unassign them from #${busyOn} first.`)
      return
    }

    if (employeeId === null && !currentAssignment) {
      setOpenAssignmentOrderId(null)
      setPickerAnchor(null)
      return
    }

    setUpdatingOrderId(orderId)
    setError('')
    setMessage('')

    try {
      const result = currentAssignment
        ? await supabase
            .from('deliveries')
            .update({
              employee_id: employeeId,
              status: employeeId === null ? 'unassigned' : 'assigned',
            })
            .eq('id', currentAssignment.id)
            .select('id, order_id, employee_id, status')
            .maybeSingle()
        : employeeId === null
          ? null
          : await supabase
              .from('deliveries')
              .insert({
                order_id: orderId,
                employee_id: employeeId,
                status: 'assigned',
              })
              .select('id, order_id, employee_id, status')
              .single()

      if (!result) {
        setOpenAssignmentOrderId(null)
        setPickerAnchor(null)
        return
      }

      if (result.error) throw result.error

      const savedAssignment: DeliveryAssignment | null = result.data

      if (!savedAssignment) {
        throw new Error(
          `Order #${orderId} assignment was not saved. Check your Supabase delivery permissions.`,
        )
      }

      setAssignments((current) => ({
        ...current,
        [orderId]: savedAssignment,
      }))

      setSelectedRiders((current) => ({
        ...current,
        [orderId]: savedAssignment.employee_id ?? NO_RIDER,
      }))

      setOpenAssignmentOrderId(null)
      setPickerAnchor(null)

      setMessage(
        employeeId === null
          ? `Rider removed from order #${orderId}.`
          : `Order #${orderId} assigned successfully.`,
      )
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : `Could not assign order #${orderId}.`,
      )
    } finally {
      setUpdatingOrderId(null)
    }
  }

  // Remove an order: a soft cancel ("Removed by admin") done in one database call.
  async function deleteOrder(orderId: number) {
    setConfirmDeleteId(null)

    setDeletingOrderId(orderId)
    setError('')
    setMessage('')

    try {
      let hardDeleted = false
      const { error: rpcError } = await supabase.rpc('admin_delete_order', {
        p_order_id: orderId,
      })

      if (rpcError) {
        // TODO: remove this fallback once migration 20261203130000 is applied
        // everywhere. It is the old two-step hard delete, which is not atomic.
        if (!isMissingFunction(rpcError)) throw rpcError

        const { error: deliveryError } = await supabase
          .from('deliveries')
          .delete()
          .eq('order_id', orderId)

        if (deliveryError) throw deliveryError

        const { error: orderError } = await supabase
          .from('orders')
          .delete()
          .eq('id', orderId)

        if (orderError) throw orderError
        hardDeleted = true
      }

      // The RPC keeps the order as Cancelled; the fallback really deletes it.
      // Update the page without reloading.
      setOrders((current) =>
        hardDeleted
          ? current.filter((order) => order.id !== orderId)
          : current.map((order) =>
              order.id === orderId ? { ...order, status: 'cancelled' } : order,
            ),
      )

      setAssignments((current) => {
        const existing = current[orderId]
        if (!existing) return current
        if (hardDeleted) {
          const updated = { ...current }
          delete updated[orderId]
          return updated
        }
        return { ...current, [orderId]: { ...existing, status: 'cancelled' } }
      })

      setSelectedRiders((current) => {
        const updated = { ...current }
        delete updated[orderId]
        return updated
      })

      if (openAssignmentOrderId === orderId) {
        setOpenAssignmentOrderId(null)
        setPickerAnchor(null)
      }

      setMessage(
        hardDeleted
          ? `Order #${orderId} removed.`
          : `Order #${orderId} removed. It now shows as Cancelled.`,
      )
    } catch (caught) {
      const text = (caught as { message?: unknown } | null)?.message
      setError(
        typeof text === 'string' && /delivered order/i.test(text)
          ? 'A delivered order cannot be removed.'
          : typeof text === 'string' && text
            ? text
            : `Could not remove order #${orderId}.`,
      )
    } finally {
      setDeletingOrderId(null)
    }
  }

  if (state === 'loading') {
    return <StaffPage title="Orders"><Skeleton label="Loading orders and delivery employees..." rows={3} /></StaffPage>
  }

  if (state === 'login') return <Navigate to="/login" replace />
  if (state === 'denied') return <Navigate to="/" replace />

  return (
    <StaffPage
      title="Orders"
      description="See every order and assign a rider from the Delivery department to each one."
    >
      {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}
      {message && <div className="notice notice-success"><p role="status">{message}</p></div>}

      {employees.length === 0 && (
        <p>No employees found in the Delivery department.</p>
      )}

      {/* Search and status filter */}
      <div className="staff-filters">
        <input
          type="search"
          aria-label="Search orders"
          placeholder="Search by order ID, customer, phone, or address..."
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value)
            setVisibleCount(PAGE_SIZE)
          }}
        />

        <fieldset className="status-tabs">
          <legend className="sr-only">Filter by status</legend>
          {['all', ...ORDER_STATUSES].map((status) => (
            <label key={status}>
              <input
                type="radio"
                name="order-status"
                value={status}
                checked={statusFilter === status}
                onChange={() => {
                  setStatusFilter(status)
                  setVisibleCount(PAGE_SIZE)
                }}
              />
              <span>
                {status === 'all' ? 'All' : STATUS_LABELS[status]}
                <span className="status-tab-count">{statusCounts[status] ?? 0}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      {orders.length === 0 ? (
        <p>No orders found.</p>
      ) : filteredOrders.length === 0 ? (
        <p>No orders match your search or selected status.</p>
      ) : (
        <>
          <p className="staff-count">
            Showing {visibleOrders.length} of {filteredOrders.length} orders.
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
                  <th scope="col">Rider</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>

              <tbody>
                {visibleOrders.map((order) => {
                  const assignment = assignments[order.id]

                  const assignedEmployee = employees.find(
                    (employee) =>
                      employee.id === assignment?.employee_id,
                  )

                  const updating = updatingOrderId === order.id
                  const deleting = deletingOrderId === order.id
                  const pickerOpen = openAssignmentOrderId === order.id

                  return (
                    <Fragment key={order.id}>
                      <tr
                        id={`dispatch-order-${order.id}`}
                        tabIndex={-1}
                      >
                        <td className="cell-order">
                          <span className="cell-main num">#{order.id}</span>
                          <span className="cell-sub">
                            {order.order_date
                              ? new Date(order.order_date).toLocaleString()
                              : '—'}
                          </span>
                        </td>

                        <td className="cell-customer">
                          <span className="cell-main">{order.customer_name || '—'}</span>
                          {order.customer_phone && (
                            <span className="cell-sub num">{order.customer_phone}</span>
                          )}
                        </td>

                        <td className="cell-address">
                          <StaffAddress address={order.delivery_address} />
                        </td>

                        <td className="cell-total">
                          <span className="num">₱{Number(order.total_amount).toFixed(2)}</span>
                          <PaymentReview orderId={order.id} />
                        </td>

                        <td className="cell-status"><span className="status-badge" data-status={order.status.toLowerCase()}>{formatStatus(order.status)}</span></td>

                        <td className="cell-rider">
                          <span className="cell-main">
                            {assignedEmployee
                              ? getRiderDisplayName(assignedEmployee)
                              : 'Unassigned'}
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={
                              employees.length === 0 ||
                              updatingOrderId !== null ||
                              deletingOrderId !== null
                            }
                            aria-expanded={pickerOpen}
                            aria-controls={
                              pickerOpen
                                ? `rider-picker-${order.id}`
                                : undefined
                            }
                            onClick={(event) => {
                              setError('')

                              if (pickerOpen) {
                                setOpenAssignmentOrderId(null)
                                setPickerAnchor(null)
                              } else {
                                const anchor = event.currentTarget

                                setRiderSearch('')
                                setVisibleRiderCount(5)
                                setPickerAnchor(anchor)
                                setPickerPosition(
                                  getPickerPosition(anchor),
                                )
                                setOpenAssignmentOrderId(order.id)
                              }
                            }}
                          >
                            {updating
                              ? 'Saving...'
                              : assignment?.employee_id
                                ? 'Reassign'
                                : 'Assign'}
                          </button>
                        </td>

                        <td className="cell-actions-col">
                          <div className="cell-actions">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              aria-expanded={expandedId === order.id}
                              aria-controls={`order-detail-${order.id}`}
                              aria-label={`${expandedId === order.id ? 'Hide' : 'Show'} details for order #${order.id}`}
                              onClick={() => {
                                setConfirmDeleteId(null)
                                setExpandedId(expandedId === order.id ? null : order.id)
                              }}
                            >
                              {expandedId === order.id ? 'Hide' : 'Details'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {expandedId === order.id && (
                        <tr id={`order-detail-${order.id}`} className="row-detail">
                          <td colSpan={7}>
                            <p>
                              <strong>Delivery notes:</strong>{' '}
                              {order.delivery_instructions || 'None for this order.'}
                            </p>
                            {confirmDeleteId === order.id ? (
                              <div className="confirm-inline" role="group" aria-label={`Remove order #${order.id}`}>
                                <p>Remove order #{order.id}? It will be marked Cancelled (removed by admin) and its stock returned.</p>
                                <button
                                  type="button"
                                  className="btn btn-danger-solid"
                                  disabled={deletingOrderId !== null || updatingOrderId !== null}
                                  onClick={() => void deleteOrder(order.id)}
                                >
                                  Yes, remove
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Keep order
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-danger btn-danger-outline"
                                disabled={
                                  deletingOrderId !== null ||
                                  updatingOrderId !== null
                                }
                                onClick={() => setConfirmDeleteId(order.id)}
                              >
                                {deleting ? 'Removing...' : 'Remove order'}
                              </button>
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

          {filteredOrders.length > visibleOrders.length && (
            <div className="staff-more">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Show more orders
              </button>
            </div>
          )}
        </>
      )}

      {/* Dispatch map: after the list, mounted only when opened */}
      {orders.length > 0 && (
        <details
          className="staff-map"
          open={mapOpen}
          onToggle={(event) => setMapOpen(event.currentTarget.open)}
        >
          <summary>Dispatch map</summary>
          {mapOpen && <DispatchMap orders={orders} assigned={assignments} />}
        </details>
      )}

      {/* Rider assignment picker */}
      {openAssignmentOrderId !== null &&
        pickerPosition !== null &&
        createPortal(
          <div
            ref={pickerRef}
            id={`rider-picker-${openAssignmentOrderId}`}
            className="rider-picker"
            style={{
              position: 'fixed',
              overflowY: 'auto',
              top: pickerPosition.top,
              left: pickerPosition.left,
              width: PICKER_WIDTH,
              maxHeight: Math.max(
                0,
                window.innerHeight - pickerPosition.top - 8,
              ),
            }}
          >
            {(() => {
              const orderId = openAssignmentOrderId
              const assignment = assignments[orderId]
              const selectedRider =
                selectedRiders[orderId] ?? NO_RIDER

              const unchanged =
                assignment === undefined
                  ? true
                  : assignment.employee_id === null

              const updating = updatingOrderId === orderId

              // Free riders first; riders on another active order stay listed but blocked.
              const filteredRiders = employees
                .filter((employee) =>
                  `${employee.first_name} ${employee.middle_initial ?? ''} ${employee.last_name}`
                    .toLowerCase()
                    .includes(riderSearch.trim().toLowerCase()),
                )
                .sort((a, b) =>
                  Number(riderBusyElsewhere(a.id, orderId) !== null) -
                  Number(riderBusyElsewhere(b.id, orderId) !== null),
                )
              const freeRiderCount = filteredRiders.filter(
                (employee) => riderBusyElsewhere(employee.id, orderId) === null,
              ).length

              const visibleRiders = filteredRiders.slice(
                0,
                visibleRiderCount,
              )

              return (
                <>
                  <label
                    htmlFor={`rider-search-${orderId}`}
                  >
                    Assign rider to order #{orderId}
                  </label>

                  <input
                    id={`rider-search-${orderId}`}
                    type="search"
                    aria-label="Search riders"
                    placeholder="Search riders..."
                    value={riderSearch}
                    disabled={updating}
                    onChange={(event) => {
                      setRiderSearch(event.target.value)
                      setVisibleRiderCount(5)
                    }}
                  />

                  <div
                    className="rider-list"
                    role="listbox"
                    aria-label={`Choose rider for order ${orderId}`}
                    onScroll={(event) => {
                      const list = event.currentTarget

                      if (
                        list.scrollTop + list.clientHeight >=
                        list.scrollHeight - 8
                      ) {
                        setVisibleRiderCount((current) =>
                          Math.min(
                            current + 5,
                            filteredRiders.length,
                          ),
                        )
                      }
                    }}
                  >
                    {visibleRiders.map((employee) => {
                      const busyOn = riderBusyElsewhere(employee.id, orderId)
                      return (
                      <button
                        key={employee.id}
                        type="button"
                        role="option"
                        aria-selected={
                          selectedRider === employee.id
                        }
                        aria-disabled={busyOn !== null || undefined}
                        disabled={updating || busyOn !== null}
                        data-busy={busyOn !== null || undefined}
                        onClick={() => {
                          setSelectedRiders((current) => ({
                            ...current,
                            [orderId]: employee.id,
                          }))

                          void assignOrder(orderId, employee.id)
                        }}
                        className="rider-option"
                      >
                        {employee.first_name}
                        {employee.middle_initial
                          ? ` ${employee.middle_initial.trim().charAt(0).toUpperCase()}.`
                          : ''}{' '}
                        {employee.last_name}
                        {busyOn !== null && (
                          <span className="rider-option-busy"> · On order #{busyOn}</span>
                        )}
                      </button>
                      )
                    })}

                    {filteredRiders.length === 0 && (
                      <p className="driver-hint">
                        No riders match your search.
                      </p>
                    )}

                    {filteredRiders.length > 0 && freeRiderCount === 0 && (
                      <p className="driver-hint">
                        Every rider is on another order. Finish or unassign one first.
                      </p>
                    )}
                  </div>

                  <div className="rider-picker-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={updating}
                      onClick={() => {
                        setOpenAssignmentOrderId(null)
                        setPickerAnchor(null)
                      }}
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-danger"
                      disabled={
                        unchanged || updatingOrderId !== null
                      }
                      onClick={() => {
                        setSelectedRiders((current) => ({
                          ...current,
                          [orderId]: NO_RIDER,
                        }))

                        void assignOrder(orderId, NO_RIDER)
                      }}
                    >
                      {updating && selectedRider === NO_RIDER
                        ? 'Saving...'
                        : 'Unassign'}
                    </button>
                  </div>
                </>
              )
            })()}
          </div>,
          document.body,
        )}
    </StaffPage>
  )
}
