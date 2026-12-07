import { useEffect, useState, type CSSProperties } from 'react'
import StaffPage from '../../components/StaffPage'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { formatPrice } from '../../lib/format'
import { paymentLabel } from '../../lib/payment'
import { loadReport, type Report } from '../../lib/api/marketplace'
import './MarketplaceAdmin.css'

const RANGES = [7, 30, 90] as const

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  completed: 'Delivered (older)',
  cancelled: 'Cancelled',
  canceled: 'Cancelled (older)',
  failed: 'Failed',
}

const statusLabel = (status: string) => STATUS_LABELS[status] ?? status.replaceAll('_', ' ')

const share = (value: number, max: number) => ({ '--share': max > 0 ? value / max : 0 }) as CSSProperties

/** "Dec 8" for a "2026-12-08" day key, read as a calendar date (no timezone shift). */
function shortDay(day: string) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export default function Reports() {
  const [days, setDays] = useState<number>(30)
  const [report, setReport] = useState<Report | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [measure, setMeasure] = useState<'sales' | 'orders'>('sales')

  useEffect(() => {
    let cancelled = false
    loadReport(days)
      .then((loaded) => {
        if (cancelled) return
        setReport(loaded)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Could not load the report.')
        setState('error')
      })
    return () => { cancelled = true }
  }, [days, reloadKey])

  return (
    <StaffPage
      title="Reports"
      description="Orders and sales over time, and where they come from. Days follow Philippine time."
    >
      <div className="mk-range" role="group" aria-label="Report period">
        {RANGES.map((range) => (
          <button
            key={range}
            type="button"
            className={days === range ? 'btn' : 'btn btn-secondary'}
            aria-pressed={days === range}
            onClick={() => {
              if (days === range) return
              setDays(range)
              setState('loading')
            }}
          >
            Last {range} days
          </button>
        ))}
      </div>

      {state === 'loading' && <Skeleton label="Loading the report..." rows={4} />}
      {state === 'error' && <ErrorCard message={error} onRetry={() => { setState('loading'); setReloadKey((key) => key + 1) }} />}

      {state === 'ready' && report && (
        report.orders === 0 ? (
          <EmptyState message={`No orders in the last ${report.days} days.`} />
        ) : (
          <ReportBody report={report} measure={measure} onMeasure={setMeasure} />
        )
      )}
    </StaffPage>
  )
}

function ReportBody({ report, measure, onMeasure }: {
  report: Report
  measure: 'sales' | 'orders'
  onMeasure: (measure: 'sales' | 'orders') => void
}) {
  const values = report.daily.map((entry) => (measure === 'sales' ? entry.sales : entry.orders))
  const max = Math.max(...values, 0)
  const format = (value: number) => (measure === 'sales' ? formatPrice(value) : `${value} ${value === 1 ? 'order' : 'orders'}`)
  const busiest = report.daily.reduce((best, entry) => (entry.orders > best.orders ? entry : best), report.daily[0])

  return (
    <>
      <ul className="mk-summary" aria-label={`Totals, last ${report.days} days`}>
        <li>
          <span className="mk-summary-label">Sales</span>
          <span className="mk-summary-value">{formatPrice(report.sales)}</span>
          <span className="mk-summary-note">Orders not cancelled, fees included</span>
        </li>
        <li>
          <span className="mk-summary-label">Orders</span>
          <span className="mk-summary-value">{report.orders}</span>
          <span className="mk-summary-note">{report.delivered} delivered, {report.active} in progress</span>
        </li>
        <li>
          <span className="mk-summary-label">Average order</span>
          <span className="mk-summary-value">{formatPrice(report.averageOrder)}</span>
        </li>
        <li>
          <span className="mk-summary-label">Cancelled</span>
          <span className="mk-summary-value">{report.cancelled}</span>
          <span className="mk-summary-note">
            {Math.round((report.cancelled / report.orders) * 100)}% of orders
          </span>
        </li>
      </ul>

      <div className="mk-report-grid">
        <section className="mk-report-card mk-report-wide" aria-labelledby="report-daily">
          <div className="mk-chart-head">
            <h2 id="report-daily">{measure === 'sales' ? 'Sales by day' : 'Orders by day'}</h2>
            <div className="mk-range" role="group" aria-label="Measure">
              <button type="button" className={measure === 'sales' ? 'btn' : 'btn btn-secondary'} aria-pressed={measure === 'sales'} onClick={() => onMeasure('sales')}>
                Sales
              </button>
              <button type="button" className={measure === 'orders' ? 'btn' : 'btn btn-secondary'} aria-pressed={measure === 'orders'} onClick={() => onMeasure('orders')}>
                Orders
              </button>
            </div>
          </div>
          <p className="mk-note">
            Busiest day: {shortDay(busiest.day)}, with {busiest.orders} {busiest.orders === 1 ? 'order' : 'orders'}.
            Highest day shown: {format(max)}.
          </p>
          <div className="mk-columns-wrap">
            <ol className="mk-columns" aria-label={measure === 'sales' ? 'Sales by day' : 'Orders by day'}>
              {report.daily.map((entry, index) => {
                const value = values[index]
                const text = `${shortDay(entry.day)}: ${formatPrice(entry.sales)}, ${entry.orders} ${entry.orders === 1 ? 'order' : 'orders'}`
                return (
                  <li key={entry.day} tabIndex={0} aria-label={text} data-empty={value === 0}>
                    <span style={share(value, max)} />
                    <span className="mk-tip" aria-hidden="true">
                      <strong>{shortDay(entry.day)}</strong><br />
                      {formatPrice(entry.sales)} · {entry.orders} {entry.orders === 1 ? 'order' : 'orders'}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
          <div className="mk-axis" aria-hidden="true">
            <span>{shortDay(report.daily[0].day)}</span>
            <span>{shortDay(report.daily[report.daily.length - 1].day)}</span>
          </div>
          <details className="mk-table-toggle">
            <summary>Show as a table</summary>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Orders</th>
                  <th scope="col">Sales</th>
                </tr>
              </thead>
              <tbody>
                {report.daily.map((entry) => (
                  <tr key={entry.day}>
                    <th scope="row">{shortDay(entry.day)}</th>
                    <td className="num">{entry.orders}</td>
                    <td className="num">{formatPrice(entry.sales)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>

        <BarCard
          id="report-status"
          title="Orders by status"
          note="Every order placed in the period."
          rows={report.byStatus.map((entry) => ({ label: statusLabel(entry.status), value: entry.count, text: String(entry.count) }))}
        />
        <BarCard
          id="report-payment"
          title="Orders by payment method"
          note="Sales leave out cancelled orders."
          rows={report.byPayment.map((entry) => ({
            label: paymentLabel(entry.method),
            value: entry.count,
            text: `${entry.count} · ${formatPrice(entry.sales)}`,
          }))}
        />
        <BarCard
          id="report-station"
          title="Orders by station"
          note="Older orders from before stations were recorded show as “No station recorded”."
          rows={report.byStation.map((entry) => ({
            label: entry.station,
            value: entry.orders,
            text: `${entry.orders} · ${formatPrice(entry.sales)}`,
          }))}
        />
        <BarCard
          id="report-products"
          title="Top products"
          note="Units sold, cancelled orders left out."
          rows={report.topProducts.map((entry) => ({
            label: entry.name,
            value: entry.quantity,
            text: `${entry.quantity} · ${formatPrice(entry.sales)}`,
          }))}
          empty="No product lines in this period."
        />
      </div>
    </>
  )
}

function BarCard({ id, title, note, rows, empty = 'Nothing to show.' }: {
  id: string
  title: string
  note: string
  rows: { label: string; value: number; text: string }[]
  empty?: string
}) {
  const max = Math.max(...rows.map((row) => row.value), 0)
  return (
    <section className="mk-report-card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p>{note}</p>
      {rows.length === 0 ? (
        <p className="mk-note">{empty}</p>
      ) : (
        <ul className="mk-bars" aria-labelledby={id}>
          {rows.map((row) => (
            <li key={row.label} title={`${row.label}: ${row.text}`}>
              <span className="mk-bars-label">{row.label}</span>
              <span className="mk-bar" aria-hidden="true"><span style={share(row.value, max)} /></span>
              <span className="mk-bars-value">{row.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
