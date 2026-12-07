import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import StaffPage from '../../components/StaffPage'
import { EmptyState, ErrorCard, FieldError, Skeleton } from '../../components/Feedback'
import { formatClock, formatPrice } from '../../lib/format'
import { normalizeBarangay } from '../../lib/stations'
import {
  EMPTY_STATION_FORM,
  addZone,
  formFromStation,
  listStations,
  removeZone,
  saveStation,
  setStationActive,
  storefrontStationId,
  updateZoneFee,
  validateStationForm,
  validateZone,
  type AdminStation,
  type StationForm,
  type StationFormErrors,
} from '../../lib/api/marketplace'
import './MarketplaceAdmin.css'

const DAYS = [
  { value: 1, short: 'Mon', long: 'Monday' },
  { value: 2, short: 'Tue', long: 'Tuesday' },
  { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' },
  { value: 5, short: 'Fri', long: 'Friday' },
  { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
]

function daysText(days: number[]) {
  if (days.length === 7) return 'Every day'
  return DAYS.filter((day) => days.includes(day.value)).map((day) => day.short).join(', ')
}

type Editing = { id: number | null } | null

export default function Stations() {
  const [stations, setStations] = useState<AdminStation[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const [zonesFor, setZonesFor] = useState<number | null>(null)
  const [confirmPause, setConfirmPause] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    listStations()
      .then((loaded) => {
        if (cancelled) return
        setStations(loaded)
        setState('ready')
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setLoadError(caught instanceof Error ? caught.message : 'Could not load the stations.')
        setState('error')
      })
    return () => { cancelled = true }
  }, [reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  const storefrontId = storefrontStationId(stations)
  const activeCount = stations.filter((station) => station.isActive).length

  async function toggleActive(station: AdminStation) {
    setBusyId(station.id)
    setNotice(null)
    try {
      await setStationActive(station.id, !station.isActive)
      setNotice({
        kind: 'success',
        text: station.isActive ? `${station.name} is paused.` : `${station.name} is listed.`,
      })
      setConfirmPause(null)
      reload()
    } catch (caught) {
      setNotice({ kind: 'error', text: caught instanceof Error ? caught.message : 'Could not change the station.' })
    } finally {
      setBusyId(null)
    }
  }

  const editingStation = editing?.id == null ? null : stations.find((station) => station.id === editing.id) ?? null
  const zonesStation = zonesFor == null ? null : stations.find((station) => station.id === zonesFor) ?? null

  return (
    <StaffPage
      title="Water stations"
      description="Add refill stations, set their fees, hours and delivery barangays, and choose which ones are listed."
      actions={
        state === 'ready' && editing === null ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setNotice(null)
              setZonesFor(null)
              setEditing({ id: null })
            }}
          >
            Add station
          </button>
        ) : undefined
      }
    >
      {notice && (
        <div className={`notice ${notice.kind === 'error' ? 'notice-error' : 'notice-success'}`}>
          <p role={notice.kind === 'error' ? 'alert' : 'status'}>{notice.text}</p>
        </div>
      )}

      {state === 'loading' && <Skeleton label="Loading stations..." rows={3} />}
      {state === 'error' && <ErrorCard message={loadError} onRetry={() => { setState('loading'); reload() }} />}

      {state === 'ready' && (
        <>
          <ul className="mk-summary" aria-label="Station totals">
            <li>
              <span className="mk-summary-label">Stations</span>
              <span className="mk-summary-value">{stations.length}</span>
            </li>
            <li>
              <span className="mk-summary-label">Listed</span>
              <span className="mk-summary-value">{activeCount}</span>
            </li>
            <li>
              <span className="mk-summary-label">Paused</span>
              <span className="mk-summary-value">{stations.length - activeCount}</span>
            </li>
          </ul>

          {storefrontId === null ? (
            <div className="notice notice-attention">
              <p role="alert">
                No station is listed, so customers can’t place orders. List a station to open checkout again.
              </p>
            </div>
          ) : (
            <p className="mk-note">
              Checkout takes orders for one station at a time: the listed station with the lowest number
              (now {stations.find((station) => station.id === storefrontId)?.name}). It’s marked “Taking orders”.
              New stations start paused so you can set them up first.
            </p>
          )}

          {editing && (
            <StationEditor
              key={editing.id ?? 'new'}
              station={editingStation}
              takenSlugs={stations.map((station) => station.slug)}
              onCancel={() => setEditing(null)}
              onSaved={(name, created) => {
                setEditing(null)
                setNotice({
                  kind: 'success',
                  text: created ? `${name} was added. It’s paused until you list it.` : `${name} was saved.`,
                })
                reload()
              }}
            />
          )}

          {zonesStation && (
            <ZoneManager
              key={zonesStation.id}
              station={zonesStation}
              onClose={() => setZonesFor(null)}
              onChanged={reload}
            />
          )}

          {stations.length === 0 ? (
            <EmptyState message="No stations yet. Add the first one to start taking orders." />
          ) : (
            <ul className="mk-station-list">
              {stations.map((station) => {
                const takingOrders = station.id === storefrontId
                const busy = busyId === station.id
                return (
                  <li key={station.id} className="mk-station" data-active={station.isActive}>
                    <div className="mk-station-head">
                      <div>
                        <h2 id={`station-${station.id}`}>{station.name}</h2>
                        <span className="mk-station-slug">
                          No. {station.id} · {station.slug}
                        </span>
                      </div>
                      <div className="mk-tags">
                        <span className="mk-tag" data-tone={station.isActive ? 'good' : 'warn'}>
                          {station.isActive ? 'Listed' : 'Paused'}
                        </span>
                        {takingOrders && <span className="mk-tag" data-tone="accent">Taking orders</span>}
                      </div>
                    </div>

                    <dl className="mk-facts">
                      <div>
                        <dt>Delivery fee</dt>
                        <dd>
                          {station.deliveryFee === 0 ? 'Free' : formatPrice(station.deliveryFee)}
                          {station.freeDeliveryMinSubtotal != null && `, free from ${formatPrice(station.freeDeliveryMinSubtotal)}`}
                        </dd>
                      </div>
                      <div>
                        <dt>Floor surcharge</dt>
                        <dd>
                          {station.floorSurcharge === 0
                            ? 'None'
                            : `${formatPrice(station.floorSurcharge)} a floor above ${station.freeFloors}`}
                        </dd>
                      </div>
                      <div>
                        <dt>Minimum order</dt>
                        <dd>{station.minimumGallons} {station.minimumGallons === 1 ? 'gallon' : 'gallons'}</dd>
                      </div>
                      <div>
                        <dt>Hours</dt>
                        <dd>
                          {daysText(station.openDays)}, {formatClock(station.opensAt)} to {formatClock(station.closesAt)}
                        </dd>
                      </div>
                      <div>
                        <dt>Delivers to</dt>
                        <dd>{station.zones.length} {station.zones.length === 1 ? 'barangay' : 'barangays'}</dd>
                      </div>
                      <div>
                        <dt>Phone</dt>
                        <dd>{station.contactPhone ?? 'Not set'}</dd>
                      </div>
                      <div>
                        <dt>Digital payments</dt>
                        <dd>
                          {[station.payment.gcash && 'GCash', station.payment.maya && 'Maya', station.payment.bank && 'Bank']
                            .filter(Boolean)
                            .join(', ') || 'Not set up'}
                        </dd>
                      </div>
                    </dl>

                    {confirmPause === station.id ? (
                      <div className="confirm-inline" role="group" aria-label={`Pause ${station.name}`}>
                        <p>
                          {takingOrders
                            ? activeCount > 1
                              ? `Pause ${station.name}? Checkout will move to the next listed station.`
                              : `Pause ${station.name}? It’s the only listed station, so customers won’t be able to order.`
                            : `Pause ${station.name}? It won’t be listed until you list it again.`}
                        </p>
                        <button
                          type="button"
                          className="btn btn-danger-solid"
                          disabled={busy}
                          onClick={() => void toggleActive(station)}
                        >
                          {busy ? 'Pausing...' : 'Yes, pause'}
                        </button>
                        <button type="button" className="btn btn-secondary" onClick={() => setConfirmPause(null)}>
                          Keep listed
                        </button>
                      </div>
                    ) : (
                      <div className="mk-actions">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          aria-describedby={`station-${station.id}`}
                          onClick={() => {
                            setNotice(null)
                            setZonesFor(null)
                            setEditing({ id: station.id })
                          }}
                        >
                          Edit details
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          aria-describedby={`station-${station.id}`}
                          aria-expanded={zonesFor === station.id}
                          onClick={() => {
                            setNotice(null)
                            setEditing(null)
                            setZonesFor(zonesFor === station.id ? null : station.id)
                          }}
                        >
                          {zonesFor === station.id ? 'Hide barangays' : 'Delivery barangays'}
                        </button>
                        {station.isActive ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-danger"
                            aria-describedby={`station-${station.id}`}
                            disabled={busyId !== null}
                            onClick={() => setConfirmPause(station.id)}
                          >
                            Pause
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            aria-describedby={`station-${station.id}`}
                            disabled={busyId !== null}
                            onClick={() => void toggleActive(station)}
                          >
                            {busy ? 'Listing...' : 'List station'}
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </StaffPage>
  )
}

// ---------------------------------------------------------------- add / edit

function StationEditor({ station, takenSlugs, onCancel, onSaved }: {
  station: AdminStation | null
  takenSlugs: string[]
  onCancel: () => void
  onSaved: (name: string, created: boolean) => void
}) {
  const [form, setForm] = useState<StationForm>(() => (station ? formFromStation(station) : EMPTY_STATION_FORM))
  const [errors, setErrors] = useState<StationFormErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const creating = station === null

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const set = (key: keyof StationForm) => (value: string) => setForm((current) => ({ ...current, [key]: value }))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaveError('')
    const checked = validateStationForm(form)
    if (!checked.ok) {
      setErrors(checked.errors)
      const first = Object.keys(checked.errors)[0]
      document.getElementById(`station-${first}`)?.focus()
      return
    }
    setErrors({})
    setSaving(true)
    try {
      await saveStation(station?.id ?? null, checked.station, checked.payment, takenSlugs)
      onSaved(checked.station.name, creating)
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : 'Could not save the station.')
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof StationForm, label: string, props: {
    type?: string
    inputMode?: 'decimal' | 'numeric' | 'tel'
    hint?: string
    wide?: boolean
    placeholder?: string
  } = {}) => {
    const id = `station-${key}`
    const hintId = props.hint ? `${id}-hint` : undefined
    const errorId = errors[key] ? `${id}-error` : undefined
    return (
      <div className={props.wide ? 'mk-wide' : undefined}>
        <label htmlFor={id}>{label}</label>
        {props.hint && <p className="field-hint" id={hintId}>{props.hint}</p>}
        <input
          id={id}
          type={props.type ?? 'text'}
          inputMode={props.inputMode}
          placeholder={props.placeholder}
          value={form[key] as string}
          aria-invalid={errors[key] ? true : undefined}
          aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
          onChange={(event) => set(key)(event.target.value)}
        />
        {errors[key] && <FieldError id={errorId}>{errors[key]}</FieldError>}
      </div>
    )
  }

  return (
    <section className="mk-panel" aria-labelledby="station-editor-heading">
      <h2 id="station-editor-heading" ref={headingRef} tabIndex={-1}>
        {creating ? 'Add a station' : `Edit ${station.name}`}
      </h2>
      <p>
        {creating
          ? 'The new station starts paused. Add its delivery barangays, then list it.'
          : 'Changes apply to new orders straight away. Orders already placed keep the fees they were charged.'}
      </p>

      <form className="mk-form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>Station</legend>
          <div className="mk-form-grid">
            {field('name', 'Station name', { wide: true })}
            {field('contactPhone', 'Station phone (optional)', {
              type: 'tel',
              inputMode: 'tel',
              hint: 'The station’s own line. Customers and riders see it; never use a rider’s personal number.',
              wide: true,
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend>Fees and minimum</legend>
          <div className="mk-form-grid">
            {field('deliveryFee', 'Delivery fee (₱)', { inputMode: 'decimal' })}
            {field('freeDeliveryMinSubtotal', 'Free delivery from (₱, optional)', {
              inputMode: 'decimal',
              hint: 'Orders at or above this amount get the base fee waived.',
            })}
            {field('floorSurcharge', 'Floor surcharge (₱ a floor)', { inputMode: 'decimal' })}
            {field('freeFloors', 'Floors carried free', { inputMode: 'numeric' })}
            {field('minimumGallons', 'Minimum order (gallons)', { inputMode: 'numeric' })}
          </div>
        </fieldset>

        <fieldset aria-describedby={errors.openDays ? 'station-openDays-error' : undefined}>
          <legend>Opening hours (Philippine time)</legend>
          <div className="mk-form-grid">
            {field('opensAt', 'Opens at', { type: 'time' })}
            {field('closesAt', 'Closes at', { type: 'time' })}
          </div>
          <div className="mk-days" role="group" aria-label="Open days">
            {DAYS.map((day, index) => (
              <label key={day.value}>
                <input
                  id={index === 0 ? 'station-openDays' : undefined}
                  type="checkbox"
                  aria-label={day.long}
                  checked={form.openDays.includes(day.value)}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    openDays: event.target.checked
                      ? [...current.openDays, day.value]
                      : current.openDays.filter((value) => value !== day.value),
                  }))}
                />
                <span aria-hidden="true">{day.short}</span>
              </label>
            ))}
          </div>
          {errors.openDays && <FieldError id="station-openDays-error">{errors.openDays}</FieldError>}
        </fieldset>

        <fieldset>
          <legend>Where customers send digital payments</legend>
          <div className="mk-form-grid">
            {field('gcash', 'GCash number (optional)', { inputMode: 'tel' })}
            {field('maya', 'Maya number (optional)', { inputMode: 'tel' })}
            <div className="mk-wide">
              <label htmlFor="station-bank">Bank details (optional)</label>
              <textarea
                id="station-bank"
                rows={3}
                value={form.bank}
                aria-invalid={errors.bank ? true : undefined}
                aria-describedby={errors.bank ? 'station-bank-error' : undefined}
                onChange={(event) => set('bank')(event.target.value)}
              />
              {errors.bank && <FieldError id="station-bank-error">{errors.bank}</FieldError>}
            </div>
          </div>
        </fieldset>

        {saveError && <div className="notice notice-error"><p role="alert">{saveError}</p></div>}

        <div className="mk-form-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Saving...' : creating ? 'Add station' : 'Save changes'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}

// ---------------------------------------------------------------- delivery barangays

function ZoneManager({ station, onClose, onChanged }: {
  station: AdminStation
  onClose: () => void
  onChanged: () => void
}) {
  const [barangay, setBarangay] = useState('')
  const [fee, setFee] = useState('0')
  const [errors, setErrors] = useState<{ barangay?: string; feeAdjustment?: string }>({})
  const [filter, setFilter] = useState('')
  const [fees, setFees] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState<number | 'add' | null>(null)
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  const key = normalizeBarangay(filter)
  const shown = station.zones.filter((zone) => !key || normalizeBarangay(zone.barangay).includes(key))

  async function run(id: number | 'add', action: () => Promise<void>, success: string) {
    setBusy(id)
    setMessage(null)
    try {
      await action()
      setMessage({ kind: 'success', text: success })
      onChanged()
      return true
    } catch (caught) {
      setMessage({ kind: 'error', text: caught instanceof Error ? caught.message : 'That change was not saved.' })
      return false
    } finally {
      setBusy(null)
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const checked = validateZone({ barangay, feeAdjustment: fee }, station.zones)
    if (!checked.ok) {
      setErrors(checked.errors)
      return
    }
    setErrors({})
    const saved = await run('add', () => addZone(station.id, checked.barangay, checked.feeAdjustment), `${checked.barangay} was added.`)
    if (saved) {
      setBarangay('')
      setFee('0')
    }
  }

  return (
    <section className="mk-panel" aria-labelledby="zones-heading">
      <h2 id="zones-heading" ref={headingRef} tabIndex={-1}>Delivery barangays: {station.name}</h2>
      <p>
        Checkout only accepts addresses in these barangays. The extra fee is added to the station’s
        {' '}{formatPrice(station.deliveryFee)} delivery fee.
      </p>

      {message && (
        <div className={`notice ${message.kind === 'error' ? 'notice-error' : 'notice-success'}`}>
          <p role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p>
        </div>
      )}

      <form className="mk-inline-form" onSubmit={add} noValidate aria-label="Add a barangay">
        <div>
          <label htmlFor="zone-barangay">Barangay</label>
          <input
            id="zone-barangay"
            value={barangay}
            aria-invalid={errors.barangay ? true : undefined}
            aria-describedby={errors.barangay ? 'zone-barangay-error' : undefined}
            onChange={(event) => setBarangay(event.target.value)}
          />
          {errors.barangay && <FieldError id="zone-barangay-error">{errors.barangay}</FieldError>}
        </div>
        <div>
          <label htmlFor="zone-fee">Extra fee (₱)</label>
          <input
            id="zone-fee"
            inputMode="decimal"
            value={fee}
            aria-invalid={errors.feeAdjustment ? true : undefined}
            aria-describedby={errors.feeAdjustment ? 'zone-fee-error' : undefined}
            onChange={(event) => setFee(event.target.value)}
          />
          {errors.feeAdjustment && <FieldError id="zone-fee-error">{errors.feeAdjustment}</FieldError>}
        </div>
        <button type="submit" className="btn" disabled={busy !== null}>
          {busy === 'add' ? 'Adding...' : 'Add barangay'}
        </button>
      </form>

      {station.zones.length === 0 ? (
        <p className="mk-note">
          No barangays yet. Until you add some, checkout turns every address away for this station.
        </p>
      ) : (
        <>
          <div className="staff-filters">
            <input
              type="search"
              aria-label="Filter barangays"
              placeholder="Filter barangays..."
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </div>
          <p className="staff-count">Showing {shown.length} of {station.zones.length} barangays.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Barangay</th>
                  <th scope="col">Extra fee</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((zone) => {
                  const draft = fees[zone.id] ?? String(zone.feeAdjustment)
                  const changed = zone.id in fees && Number(draft.replace(/,/g, '')) !== zone.feeAdjustment
                  return (
                    <tr key={zone.id}>
                      <th scope="row">{zone.barangay}</th>
                      <td>
                        <input
                          className="mk-fee-input"
                          inputMode="decimal"
                          aria-label={`Extra fee for ${zone.barangay}`}
                          value={draft}
                          onChange={(event) => setFees((current) => ({ ...current, [zone.id]: event.target.value }))}
                        />
                      </td>
                      <td>
                        {confirmRemove === zone.id ? (
                          <div className="confirm-inline" role="group" aria-label={`Remove ${zone.barangay}`}>
                            <p>Stop delivering to {zone.barangay}?</p>
                            <button
                              type="button"
                              className="btn btn-danger-solid"
                              disabled={busy !== null}
                              onClick={() => void run(zone.id, () => removeZone(zone.id), `${zone.barangay} was removed.`)
                                .then(() => setConfirmRemove(null))}
                            >
                              Yes, remove
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setConfirmRemove(null)}>
                              Keep
                            </button>
                          </div>
                        ) : (
                          <div className="cell-actions">
                            <button
                              type="button"
                              className="btn btn-secondary"
                              aria-label={`Save fee for ${zone.barangay}`}
                              disabled={!changed || busy !== null}
                              onClick={() => {
                                const checked = validateZone({ barangay: zone.barangay, feeAdjustment: draft }, station.zones, zone.id)
                                if (!checked.ok) {
                                  setMessage({ kind: 'error', text: checked.errors.feeAdjustment ?? 'Check the fee.' })
                                  return
                                }
                                void run(zone.id, () => updateZoneFee(zone.id, checked.feeAdjustment), `${zone.barangay} fee saved.`)
                                  .then((saved) => {
                                    if (!saved) return
                                    setFees((current) => {
                                      const next = { ...current }
                                      delete next[zone.id]
                                      return next
                                    })
                                  })
                              }}
                            >
                              {busy === zone.id ? 'Saving...' : 'Save fee'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-danger"
                              aria-label={`Remove ${zone.barangay}`}
                              disabled={busy !== null}
                              onClick={() => setConfirmRemove(zone.id)}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mk-form-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Done</button>
      </div>
    </section>
  )
}
