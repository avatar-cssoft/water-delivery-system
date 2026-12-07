import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StaffPage from '../../components/StaffPage'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { listRiders, phoneMatches, type RiderSummary } from '../../lib/api/marketplace'
import './MarketplaceAdmin.css'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'available', label: 'Available' },
  { id: 'busy', label: 'On a delivery' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

const matches = (rider: RiderSummary, filter: FilterId) =>
  filter === 'all' || (filter === 'available' ? rider.available : !rider.available)

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '—')

export default function Riders() {
  const [riders, setRiders] = useState<RiderSummary[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterId>('all')

  useEffect(() => {
    let cancelled = false
    listRiders()
      .then((loaded) => {
        if (cancelled) return
        setRiders(loaded)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Could not load the riders.')
        setState('error')
      })
    return () => { cancelled = true }
  }, [reloadKey])

  const term = search.trim().toLowerCase()
  const searched = riders.filter((rider) =>
    !term || rider.name.toLowerCase().includes(term) || phoneMatches(rider.phone, term))
  const counts = Object.fromEntries(FILTERS.map((entry) => [entry.id, searched.filter((rider) => matches(rider, entry.id)).length]))
  const shown = searched.filter((rider) => matches(rider, filter))

  const available = riders.filter((rider) => rider.available).length
  const activeDeliveries = riders.reduce((sum, rider) => sum + rider.active, 0)
  const delivered = riders.reduce((sum, rider) => sum + rider.delivered, 0)

  return (
    <StaffPage
      title="Rider pool"
      description="Riders in the Delivery department, who is free now and how many deliveries each has finished."
      actions={
        <>
          <Link className="btn btn-secondary" to="/admin/orders">Assign orders</Link>
          <Link className="btn" to="/admin/employees/add?department=Delivery">Add a rider</Link>
        </>
      }
    >
      {state === 'loading' && <Skeleton label="Loading riders..." rows={3} />}
      {state === 'error' && <ErrorCard message={error} onRetry={() => { setState('loading'); setReloadKey((key) => key + 1) }} />}

      {state === 'ready' && (
        <>
          <ul className="mk-summary" aria-label="Rider totals">
            <li>
              <span className="mk-summary-label">Riders</span>
              <span className="mk-summary-value">{riders.length}</span>
            </li>
            <li>
              <span className="mk-summary-label">Available now</span>
              <span className="mk-summary-value">{available}</span>
            </li>
            <li>
              <span className="mk-summary-label">Deliveries in progress</span>
              <span className="mk-summary-value">{activeDeliveries}</span>
            </li>
            <li>
              <span className="mk-summary-label">Delivered, all time</span>
              <span className="mk-summary-value">{delivered}</span>
            </li>
          </ul>

          {riders.length === 0 ? (
            <EmptyState message="No riders yet. Add an employee in the Delivery department to build the pool.">
              <Link className="btn" to="/admin/employees/add?department=Delivery">Add a rider</Link>
            </EmptyState>
          ) : (
            <>
              <div className="staff-filters">
                <input
                  type="search"
                  aria-label="Search riders"
                  placeholder="Search by name or phone..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <fieldset className="status-tabs">
                  <legend className="sr-only">Show</legend>
                  {FILTERS.map((entry) => (
                    <label key={entry.id}>
                      <input
                        type="radio"
                        name="rider-filter"
                        value={entry.id}
                        checked={filter === entry.id}
                        onChange={() => setFilter(entry.id)}
                      />
                      <span>
                        {entry.label}
                        <span className="status-tab-count">{counts[entry.id]}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>

              {shown.length === 0 ? (
                <p>No riders match your search.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">Rider</th>
                        <th scope="col">Phone</th>
                        <th scope="col">Now</th>
                        <th scope="col">Delivered</th>
                        <th scope="col">Cancelled or failed</th>
                        <th scope="col">Last assigned</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((rider) => (
                        <tr key={rider.id}>
                          <td>
                            <span className="cell-main">{rider.name}</span>
                            <span className="cell-sub">
                              {rider.kind === 'legacy' ? 'Older rider account' : 'Delivery department'}
                            </span>
                          </td>
                          <td className="num">{rider.phone ?? '—'}</td>
                          <td>
                            {rider.available ? (
                              <span className="mk-tag" data-tone="good">Available</span>
                            ) : (
                              <span className="mk-tag" data-tone="warn">
                                {rider.active} {rider.active === 1 ? 'delivery' : 'deliveries'}
                              </span>
                            )}
                          </td>
                          <td className="num">{rider.delivered}</td>
                          <td className="num">{rider.cancelled}</td>
                          <td className="num">{formatDate(rider.lastAssigned)}</td>
                          <td>
                            {rider.kind === 'employee' ? (
                              <Link
                                className="btn btn-secondary"
                                to={`/admin/employees/edit?id=${rider.id}`}
                                aria-label={`Edit ${rider.name}`}
                              >
                                Edit
                              </Link>
                            ) : (
                              <span className="cell-sub">Edit in Supabase</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mk-note">
                “Available” means no assigned order is still pending, being prepared or out for delivery.
                It doesn’t track whether the rider is on shift.
              </p>
            </>
          )}
        </>
      )}
    </StaffPage>
  )
}
