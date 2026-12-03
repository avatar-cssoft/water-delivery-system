import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { withTimeout } from '../lib/network'
import { downloadJson } from '../lib/download'
import { ErrorCard } from './Feedback'

/** The customer's data rights: marketing consent, a copy of their data, and deletion. */
export default function PrivacyControls({ userId }: { userId: string }) {
  const [marketing, setMarketing] = useState<boolean | null>(null)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [deletionRequested, setDeletionRequested] = useState(false)
  const [confirmingDeletion, setConfirmingDeletion] = useState(false)
  const deleteTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const { data } = await withTimeout(supabase.from('profiles')
          .select('marketing_sms_opt_in').eq('id', userId).single())
        if (active) setMarketing(Boolean((data as { marketing_sms_opt_in?: boolean } | null)?.marketing_sms_opt_in))
      } catch {
        // The consent box stays hidden if the column isn't there yet.
      }
    }
    void load()
    return () => { active = false }
  }, [userId])

  async function changeMarketing(next: boolean) {
    setMessage('')
    setProblem('')
    setMarketing(next)
    try {
      const { error } = await withTimeout(supabase.from('profiles')
        .update({ marketing_sms_opt_in: next }).eq('id', userId))
      if (error) throw error
      setMessage(next ? 'You’ll get promotional texts.' : 'You won’t get promotional texts.')
    } catch {
      setMarketing(!next)
      setProblem('We couldn’t save that choice. Try again.')
    }
  }

  async function exportData() {
    setBusy(true)
    setMessage('')
    setProblem('')
    try {
      const { data, error } = await withTimeout(supabase.rpc('export_my_data'))
      if (error || !data) throw error ?? new Error('No data')
      downloadJson(data, 'my-avatar-data.json')
      setMessage('Your data was downloaded as a JSON file.')
    } catch {
      setProblem('We couldn’t prepare your data. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  async function requestDeletion() {
    setConfirmingDeletion(false)
    setBusy(true)
    setMessage('')
    setProblem('')
    try {
      const { error } = await withTimeout(supabase.rpc('request_account_deletion'))
      if (error) throw error
      setDeletionRequested(true)
      setMessage('We received your request. The station will confirm once your account is deleted.')
    } catch {
      setProblem('We couldn’t send your request. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card privacy-controls" aria-labelledby="privacy-controls-heading">
      <div className="card-section stack">
        <h2 id="privacy-controls-heading">Privacy and your data</h2>
        {marketing !== null && (
          <div className="checkbox-field">
            <input
              id="marketing-sms"
              type="checkbox"
              checked={marketing}
              onChange={event => void changeMarketing(event.target.checked)}
            />
            <label htmlFor="marketing-sms">Text me promotions and offers (optional)</label>
          </div>
        )}
        <div className="actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void exportData()}>
            Download my data
          </button>
          {!confirmingDeletion && <button
            type="button"
            ref={deleteTrigger}
            className="btn btn-secondary"
            disabled={busy || deletionRequested}
            onClick={() => { setMessage(''); setProblem(''); setConfirmingDeletion(true) }}
          >
            {deletionRequested ? 'Deletion requested' : 'Request account deletion'}
          </button>}
        </div>
        {confirmingDeletion && (
          <div className="confirm-inline" role="group" aria-label="Request account deletion">
            <p>Ask us to delete your account? Your orders and saved addresses will be removed once the station has finished any open orders.</p>
            <button type="button" className="btn btn-danger-solid" autoFocus onClick={() => void requestDeletion()}>
              Yes, ask to delete
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setConfirmingDeletion(false)
                window.setTimeout(() => deleteTrigger.current?.focus(), 0)
              }}
            >
              Keep my account
            </button>
          </div>
        )}
        <div role="status">{message && <p>{message}</p>}</div>
        {problem && <ErrorCard message={problem} />}
        <Link to="/privacy">Read the privacy notice</Link>
      </div>
    </section>
  )
}
