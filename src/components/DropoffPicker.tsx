import { useMemo, useRef, useState } from 'react'
import DeliveryMap from './DeliveryMap'
import type { Point } from '../lib/deliveryMap'
import { POOR_ACCURACY_METERS } from '../lib/geo'

export default function DropoffPicker({ point, onChange }: {
  point: Point | null
  onChange: (value: Point | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Point | null>(null)
  const [message, setMessage] = useState('')
  // How close the device says its last location reading is, in metres.
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const locationRequest = useRef(0)
  // A stable list, so the preview map isn't re-fitted on every keystroke around it.
  const preview = useMemo(() => point ? [{ ...point, label: 'Drop-off' }] : [], [point])

  function close() {
    locationRequest.current += 1
    setOpen(false)
  }

  function locate() {
    if (!navigator.geolocation) {
      setMessage('Device location is unavailable.')
      return
    }
    const request = ++locationRequest.current
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRequest.current) return
      setDraft({ latitude: coords.latitude, longitude: coords.longitude })
      setAccuracy(Number.isFinite(coords.accuracy) ? Math.round(coords.accuracy) : null)
      setMessage('')
    }, () => {
      if (request === locationRequest.current) setMessage('Location unavailable. Choose a point on the map or use the written address.')
    }, { timeout: 12000 })
  }

  return (
    <div className="delivery-panel dropoff-picker">
      <button className="btn btn-secondary" type="button" onClick={() => { setDraft(point); setAccuracy(null); setMessage(''); setOpen(true) }}>
        {point ? 'Adjust drop-off pin' : 'Set drop-off pin (optional)'}
      </button>
      {point && <button className="btn btn-secondary" type="button" onClick={() => { onChange(null); close() }}>Remove pin</button>}
      {point && !open && (
        <div className="dropoff-preview">
          <DeliveryMap label="Drop-off preview" markers={preview} />
        </div>
      )}
      {open && <>
        <p>Tap the map to mark the entrance, or use your device location.</p>
        <DeliveryMap label="Choose your drop-off" markers={draft ? [{ ...draft, label: 'Drop-off' }] : []}
          onPick={value => {
            locationRequest.current += 1
            setMessage('Pin positioned. Choose Confirm pin to save it.')
            setAccuracy(null)
            setDraft(value)
          }} />
        <button className="btn btn-secondary" type="button" onClick={locate}>Use my location</button>
        <button className="btn" type="button" disabled={!draft} onClick={() => { onChange(draft); close() }}>Confirm pin</button>
        <button className="btn btn-secondary" type="button" onClick={close}>Cancel pin edit</button>
        {message && <p role="status">{message}</p>}
        {accuracy !== null && (
          <p role="status" className={accuracy > POOR_ACCURACY_METERS ? 'field-warning' : undefined}>
            Location accurate to about ±{accuracy} m.
            {accuracy > POOR_ACCURACY_METERS && ' That’s not very precise. Check the pin sits on your entrance, or move it on the map, before you confirm.'}
          </p>
        )}
      </>}
    </div>
  )
}
