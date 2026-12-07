import { useEffect, useState } from 'react'
import StaffPage from '../../components/StaffPage'
import PaymentReview from '../../components/PaymentReview'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { formatPrice } from '../../lib/format'
import { downloadCsv } from '../../lib/download'
import { PAYMENT_METHODS, paymentLabel, paymentStatusLabel } from '../../lib/payment'
import {
  isCancelledStatus,
  listTransactions,
  manilaDay,
  paymentBucket,
  summarizeTransactions,
  type Transaction,
} from '../../lib/api/marketplace'
import './MarketplaceAdmin.css'

const PAGE_SIZE = 25

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: null, label: 'All time' },
] as const

const BUCKETS = [
  { id: 'all', label: 'All' },
  { id: 'collected', label: 'Paid' },
  { id: 'awaiting', label: 'Awaiting payment' },
  { id: 'cod_due', label: 'Cash due on delivery' },
  { id: 'failed', label: 'Not received' },
  { id: 'void', label: 'Cancelled orders' },
] as const

type BucketId = (typeof BUCKETS)[number]['id']

const formatDateTime = (value: string | null) => (value ? new Date(value).toLocaleString() : '—')

export default function Transactions() {
  const [days, setDays] = useState<number | null>(30)
  const [rows, setRows] = useState<Transaction[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [bucket, setBucket] = useState<BucketId>('all')
  const [method, setMethod] = useState('all')
  const [visible, setVisible] = useState(PAGE_SIZE)

  useEffect(() => {
    let cancelled = false
    listTransactions(days)
      .then((loaded) => {
        if (cancelled) return
        setRows(loaded)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Could not load the transactions.')
        setState('error')
      })
    return () => { cancelled = true }
  }, [days, reloadKey])

  const term = search.trim().toLowerCase()
  const searched = rows.filter((row) =>
    (method === 'all' || row.method === method) &&
    (!term ||
      row.reference.toLowerCase().includes(term) ||
      String(row.id).includes(term) ||
      row.customer.toLowerCase().includes(term) ||
      (row.paymentReference ?? '').toLowerCase().includes(term)))
  const counts = Object.fromEntries(BUCKETS.map((entry) => [
    entry.id,
    entry.id === 'all' ? searched.length : searched.filter((row) => paymentBucket(row) === entry.id).length,
  ]))
  const filtered = bucket === 'all' ? searched : searched.filter((row) => paymentBucket(row) === bucket)
  const shown = filtered.slice(0, visible)
  const totals = summarizeTransactions(searched)
  const rangeLabel = RANGES.find((range) => range.days === days)?.label ?? ''

  function exportCsv() {
    downloadCsv(
      ['Order', 'Date', 'Customer', 'Station', 'Order status', 'Payment method', 'Payment status', 'Payment reference', 'Subtotal', 'Delivery fee', 'Total'],
      filtered.map((row) => [
        row.reference,
        row.date ? new Date(row.date).toISOString() : '',
        row.customer,
        row.station,
        row.orderStatus,
        paymentLabel(row.method),
        paymentStatusLabel(row.paymentStatus, row.method),
        row.paymentReference ?? '',
        row.subtotal.toFixed(2),
        row.deliveryFee.toFixed(2),
        row.total.toFixed(2),
      ]),
      `transactions-${manilaDay(new Date())}.csv`,
    )
  }

  return (
    <StaffPage
      title="Transactions"
      description="Payments for every order: what’s been paid, what’s still being checked and the cash riders will collect."
      actions={
        state === 'ready' ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => { setState('loading'); setReloadKey((key) => key + 1) }}>
              Refresh
            </button>
            {filtered.length > 0 && (
              <button type="button" className="btn btn-secondary" onClick={exportCsv}>Download CSV</button>
            )}
          </>
        ) : undefined
      }
    >
      <div className="mk-range" role="group" aria-label="Date range">
        {RANGES.map((range) => (
          <button
            key={range.label}
            type="button"
            className={days === range.days ? 'btn' : 'btn btn-secondary'}
            aria-pressed={days === range.days}
            onClick={() => {
              if (days === range.days) return
              setDays(range.days)
              setVisible(PAGE_SIZE)
              setState('loading')
            }}
          >
            {range.label}
          </button>
        ))}
      </div>

      {state === 'loading' && <Skeleton label="Loading transactions..." rows={4} />}
      {state === 'error' && <ErrorCard message={error} onRetry={() => { setState('loading'); setReloadKey((key) => key + 1) }} />}

      {state === 'ready' && (
        <>
          <h2 className="sr-only">Totals, {rangeLabel.toLowerCase()}</h2>
          <ul className="mk-summary" aria-label={`Payment totals, ${rangeLabel.toLowerCase()}`}>
            <li>
              <span className="mk-summary-label">Paid</span>
              <span className="mk-summary-value">{formatPrice(totals.collected)}</span>
              <span className="mk-summary-note">Includes {formatPrice(totals.deliveryFees)} in delivery fees</span>
            </li>
            <li>
              <span className="mk-summary-label">Awaiting payment</span>
              <span className="mk-summary-value">{formatPrice(totals.awaiting)}</span>
              <span className="mk-summary-note">GCash, Maya and bank, not yet confirmed</span>
            </li>
            <li>
              <span className="mk-summary-label">Cash due on delivery</span>
              <span className="mk-summary-value">{formatPrice(totals.codDue)}</span>
            </li>
            <li>
              <span className="mk-summary-label">Not received</span>
              <span className="mk-summary-value">{formatPrice(totals.failed)}</span>
            </li>
          </ul>

          {rows.length === 0 ? (
            <EmptyState message={days === null ? 'No orders yet.' : `No orders in the ${rangeLabel.toLowerCase()}.`} />
          ) : (
            <>
              <div className="staff-filters">
                <input
                  type="search"
                  aria-label="Search transactions"
                  placeholder="Search by order, customer or payment reference..."
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                />
                <label className="sr-only" htmlFor="transaction-method">Payment method</label>
                <select
                  id="transaction-method"
                  value={method}
                  onChange={(event) => {
                    setMethod(event.target.value)
                    setVisible(PAGE_SIZE)
                  }}
                >
                  <option value="all">All payment methods</option>
                  {PAYMENT_METHODS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
                <fieldset className="status-tabs">
                  <legend className="sr-only">Payment state</legend>
                  {BUCKETS.map((entry) => (
                    <label key={entry.id}>
                      <input
                        type="radio"
                        name="transaction-bucket"
                        value={entry.id}
                        checked={bucket === entry.id}
                        onChange={() => {
                          setBucket(entry.id)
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
                <p>No transactions match your search.</p>
              ) : (
                <>
                  <p className="staff-count">Showing {shown.length} of {filtered.length} transactions.</p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th scope="col">Order</th>
                          <th scope="col">Customer</th>
                          <th scope="col">Station</th>
                          <th scope="col">Payment</th>
                          <th scope="col">Order status</th>
                          <th scope="col">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <span className="cell-main num">{row.reference}</span>
                              <span className="cell-sub">{formatDateTime(row.date)}</span>
                            </td>
                            <td>{row.customer}</td>
                            <td>{row.station}</td>
                            <td>
                              <span className="cell-main">{paymentLabel(row.method)}</span>
                              <span className="cell-sub">
                                {paymentStatusLabel(row.paymentStatus, row.method)}
                                {row.paymentReference && <> · Ref. <span className="num">{row.paymentReference}</span></>}
                              </span>
                              {!isCancelledStatus(row.orderStatus) && <PaymentReview orderId={row.id} />}
                            </td>
                            <td>
                              <span className="status-badge" data-status={row.orderStatus.toLowerCase()}>
                                {row.orderStatus.replaceAll('_', ' ')}
                              </span>
                            </td>
                            <td>
                              <span className="cell-main num">{formatPrice(row.total)}</span>
                              <span className="cell-sub num">
                                {formatPrice(row.subtotal)} + {formatPrice(row.deliveryFee)} fee
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {filtered.length > shown.length && (
                    <div className="staff-more">
                      <button type="button" className="btn btn-secondary" onClick={() => setVisible((count) => count + PAGE_SIZE)}>
                        Show more transactions
                      </button>
                    </div>
                  )}
                </>
              )}
              <p className="mk-note">
                Totals follow your search and payment method choice. Cancelled orders aren’t counted as money owed.
                Use “Payment” on a row to check a receipt or mark it paid; the change is kept in the order history.
                Use Refresh to update the totals afterwards.
              </p>
            </>
          )}
        </>
      )}
    </StaffPage>
  )
}
