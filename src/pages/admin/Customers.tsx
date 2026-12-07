import { Fragment, useEffect, useState } from 'react'
import StaffPage from '../../components/StaffPage'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { formatPrice } from '../../lib/format'
import {
  listCustomerOrders,
  listCustomers,
  phoneMatches,
  type CustomerSummary,
} from '../../lib/api/marketplace'
import './MarketplaceAdmin.css'

const PAGE_SIZE = 25

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'ordering', label: 'Has an active order' },
  { id: 'ordered', label: 'Has ordered' },
  { id: 'never', label: 'No orders yet' },
  { id: 'deletion', label: 'Asked to delete account' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

const SORTS = {
  newest: { label: 'Newest first', compare: (a: CustomerSummary, b: CustomerSummary) => (b.joined ?? '').localeCompare(a.joined ?? '') },
  orders: { label: 'Most orders', compare: (a: CustomerSummary, b: CustomerSummary) => b.orders - a.orders },
  spent: { label: 'Most spent', compare: (a: CustomerSummary, b: CustomerSummary) => b.spent - a.spent },
  recent: { label: 'Ordered most recently', compare: (a: CustomerSummary, b: CustomerSummary) => (b.lastOrder ?? '').localeCompare(a.lastOrder ?? '') },
  name: { label: 'Name A to Z', compare: (a: CustomerSummary, b: CustomerSummary) => a.name.localeCompare(b.name) },
}

type SortId = keyof typeof SORTS

const matchesFilter = (customer: CustomerSummary, filter: FilterId) => {
  switch (filter) {
    case 'ordering': return customer.activeOrders > 0
    case 'ordered': return customer.orders > 0
    case 'never': return customer.orders === 0
    case 'deletion': return customer.deletionRequested
    default: return true
  }
}

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '—')

export default function Customers() {
  const [customers, setCustomers] = useState<CustomerSummary[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterId>('all')
  const [sort, setSort] = useState<SortId>('newest')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listCustomers()
      .then((loaded) => {
        if (cancelled) return
        setCustomers(loaded)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Could not load the customers.')
        setState('error')
      })
    return () => { cancelled = true }
  }, [reloadKey])

  const term = search.trim().toLowerCase()
  const searched = customers.filter((customer) =>
    !term ||
    customer.name.toLowerCase().includes(term) ||
    phoneMatches(customer.phone, term) ||
    (customer.address ?? '').toLowerCase().includes(term))
  const counts = Object.fromEntries(FILTERS.map((entry) => [entry.id, searched.filter((customer) => matchesFilter(customer, entry.id)).length]))
  const filtered = searched.filter((customer) => matchesFilter(customer, filter)).sort(SORTS[sort].compare)
  const shown = filtered.slice(0, visible)

  const totals = {
    customers: customers.length,
    ordered: customers.filter((customer) => customer.orders > 0).length,
    active: customers.filter((customer) => customer.activeOrders > 0).length,
    deletion: customers.filter((customer) => customer.deletionRequested).length,
  }

  return (
    <StaffPage
      title="Customers"
      description="Everyone with a customer account, what they’ve ordered and when they last ordered."
    >
      {state === 'loading' && <Skeleton label="Loading customers..." rows={4} />}
      {state === 'error' && <ErrorCard message={error} onRetry={() => { setState('loading'); setReloadKey((key) => key + 1) }} />}

      {state === 'ready' && (
        <>
          <ul className="mk-summary" aria-label="Customer totals">
            <li>
              <span className="mk-summary-label">Customers</span>
              <span className="mk-summary-value">{totals.customers}</span>
            </li>
            <li>
              <span className="mk-summary-label">Have ordered</span>
              <span className="mk-summary-value">{totals.ordered}</span>
            </li>
            <li>
              <span className="mk-summary-label">Order in progress</span>
              <span className="mk-summary-value">{totals.active}</span>
            </li>
            <li>
              <span className="mk-summary-label">Deletion requests</span>
              <span className="mk-summary-value">{totals.deletion}</span>
              {totals.deletion > 0 && <span className="mk-summary-note">Filter by “Asked to delete account” to see them.</span>}
            </li>
          </ul>

          {customers.length === 0 ? (
            <EmptyState message="No customer accounts yet." />
          ) : (
            <>
              <div className="staff-filters">
                <input
                  type="search"
                  aria-label="Search customers"
                  placeholder="Search by name, phone or address..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                />
                <label className="sr-only" htmlFor="customer-sort">Sort customers</label>
                <select id="customer-sort" value={sort} onChange={(event) => setSort(event.target.value as SortId)}>
                  {Object.entries(SORTS).map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
                </select>
                <fieldset className="status-tabs">
                  <legend className="sr-only">Show</legend>
                  {FILTERS.map((entry) => (
                    <label key={entry.id}>
                      <input
                        type="radio"
                        name="customer-filter"
                        value={entry.id}
                        checked={filter === entry.id}
                        onChange={() => {
                          setFilter(entry.id)
                          setVisible(PAGE_SIZE)
                        }}
                      />
                      <span>
                        {entry.label}
                        <span className="status-tab-count">{counts[entry.id]}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>

              {filtered.length === 0 ? (
                <p>No customers match your search.</p>
              ) : (
                <>
                  <p className="staff-count">Showing {shown.length} of {filtered.length} customers.</p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Customer</th>
                          <th scope="col">Phone</th>
                          <th scope="col">Orders</th>
                          <th scope="col">Spent</th>
                          <th scope="col">Last order</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((customer) => (
                          <Fragment key={customer.id}>
                            <tr>
                              <td>
                                <span className="cell-main">{customer.name}</span>
                                <span className="cell-sub">Joined {formatDate(customer.joined)}</span>
                                {customer.deletionRequested && (
                                  <span className="mk-tag" data-tone="bad">Asked to delete account</span>
                                )}
                              </td>
                              <td className="num">{customer.phone ?? '—'}</td>
                              <td>
                                <span className="cell-main num">{customer.orders}</span>
                                {customer.activeOrders > 0 && (
                                  <span className="cell-sub">{customer.activeOrders} in progress</span>
                                )}
                              </td>
                              <td className="num">{formatPrice(customer.spent)}</td>
                              <td className="num">{formatDate(customer.lastOrder)}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  aria-expanded={expanded === customer.id}
                                  aria-controls={`customer-detail-${customer.id}`}
                                  aria-label={`${expanded === customer.id ? 'Hide' : 'Show'} details for ${customer.name}`}
                                  onClick={() => setExpanded(expanded === customer.id ? null : customer.id)}
                                >
                                  {expanded === customer.id ? 'Hide' : 'Details'}
                                </button>
                              </td>
                            </tr>
                            {expanded === customer.id && (
                              <tr id={`customer-detail-${customer.id}`} className="row-detail">
                                <td colSpan={6}>
                                  <CustomerDetail customer={customer} />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filtered.length > shown.length && (
                    <div className="staff-more">
                      <button type="button" className="btn btn-secondary" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
                        Show more customers
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </StaffPage>
  )
}

type CustomerOrder = Awaited<ReturnType<typeof listCustomerOrders>>[number]

function CustomerDetail({ customer }: { customer: CustomerSummary }) {
  const [orders, setOrders] = useState<CustomerOrder[] | null>(customer.orders === 0 ? [] : null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (customer.orders === 0) return
    let cancelled = false
    listCustomerOrders(customer.id)
      .then((loaded) => { if (!cancelled) setOrders(loaded) })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught instanceof Error ? caught.message : 'Could not load this customer’s orders.')
      })
    return () => { cancelled = true }
  }, [customer.id, customer.orders])

  return (
    <>
      <p><strong>Profile address:</strong> {customer.address ?? 'None on file.'}</p>
      <p>
        <strong>Orders:</strong> {customer.orders} placed, {customer.delivered} delivered, {customer.cancelled} cancelled.
      </p>
      {error && <p role="alert">{error}</p>}
      {orders === null && !error && <Skeleton label="Loading orders..." rows={2} />}
      {orders !== null && orders.length > 0 && (
        <table className="data-table">
          <caption className="sr-only">Latest orders from {customer.name}</caption>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Date</th>
              <th scope="col">Status</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="num">{order.order_reference || `#${order.id}`}</td>
                <td className="num">{formatDate(order.order_date)}</td>
                <td>
                  <span className="status-badge" data-status={order.status.toLowerCase()}>
                    {order.status.replaceAll('_', ' ')}
                  </span>
                </td>
                <td className="num">{formatPrice(Number(order.total_amount))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
