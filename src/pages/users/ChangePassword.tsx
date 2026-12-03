import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import PasswordToggle from '../../components/PasswordToggle'
import PasswordRules from '../../components/PasswordRules'
import {
  validateNewPassword,
  validatePasswordConfirmation,
} from '../../lib/validation/password'
import { ErrorCard, FieldError, Skeleton } from '../../components/Feedback'

export default function ChangePassword() {
  const [checkingAccount, setCheckingAccount] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [accessError, setAccessError] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true

    const verifyAccount = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (!active) return

        if (userError) {
          setAccessError(
            'We could not verify your account. Please try again or sign in again.',
          )
        } else if (!user) {
          return
        } else {
          setAuthorized(true)
        }
      } catch {
        if (active) {
          setAccessError(
            'We could not verify your account. Check your connection and try again.',
          )
        }
      } finally {
        if (active) setCheckingAccount(false)
      }
    }

    void verifyAccount()

    return () => {
      active = false
    }
  }, [])

  const currentPasswordError = currentPassword
    ? null
    : 'Enter your current password.'
  const passwordError = validateNewPassword(newPassword)
  const confirmationError = validatePasswordConfirmation(
    newPassword,
    confirmation,
  )

  const handleChange = (update: (value: string) => void, value: string) => {
    update(value)
    setError('')
    setMessage('')
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setError('')
    setMessage('')

    if (
      currentPasswordError ||
      passwordError ||
      confirmationError ||
      saving
    ) {
      return
    }

    setSaving(true)

    try {
      const { data, error: updateError } = await supabase.auth.updateUser({
        current_password: currentPassword,
        password: newPassword,
      })

      if (updateError) {
        const detail = updateError.message.toLowerCase()
        if (/current.?password|password.{0,20}(incorrect|invalid)/.test(detail)) {
          setError('Your current password is incorrect. Please try again.')
          return
        }
        setError(`Could not update your password. ${updateError.message}`)
        return
      }

      if (!data.user) {
        setError('We could not confirm the password update. Please try again.')
        return
      }

      // A changed password should sign out every other device, in case one was lost or shared.
      // Best effort: the password is already changed if this fails.
      try {
        await supabase.auth.signOut?.({ scope: 'others' })
      } catch {
        // Nothing to undo.
      }

      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setSubmitted(false)
      setMessage('Your password has been changed.')
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? `Could not update your password. ${updateError.message}`
          : 'Could not update your password. Check your connection and try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  if (checkingAccount) {
    return (
      <main className="page page-narrow password-page stack" aria-busy="true">
        <h1>Change password</h1>
        <Skeleton label="Checking your account..." />
      </main>
    )
  }

  if (accessError) {
    return (
      <main className="page page-narrow password-page stack">
        <h1>Change password</h1>
        <ErrorCard message={accessError} />
        <div className="settings-list">
          <Link className="settings-action" to="/settings">
            Back to Settings
          </Link>
        </div>
      </main>
    )
  }

  if (!authorized) {
    return <Navigate to="/login" replace />
  }

  return (
    <main className="page page-narrow password-page stack">
      <div>
        <h1>Change password</h1>
        <p>Confirm your current password, then choose a new one.</p>
      </div>

      {error && <ErrorCard message={error} />}
      {message && <div className="notice"><p role="status">{message}</p></div>}

      <form className="form-card" aria-label="Change password" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="current-password">Current password</label>
          <div className="password-field">
          <input
            id="current-password"
            type={showCurrent ? 'text' : 'password'}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) =>
              handleChange(setCurrentPassword, event.target.value)
            }
            aria-invalid={submitted && Boolean(currentPasswordError)}
            aria-describedby={
              submitted && currentPasswordError
                ? 'current-password-error'
                : undefined
            }
            disabled={saving}
            required
          />
          <PasswordToggle controls="current-password" visible={showCurrent} onToggle={() => setShowCurrent(v => !v)} />
          </div>
          {submitted && currentPasswordError && (
            <FieldError id="current-password-error">
              {currentPasswordError}
            </FieldError>
          )}
        </div>

        <div className="field">
          <label htmlFor="new-password">New password</label>
          <div className="password-field">
          <input
            id="new-password"
            type={showNew ? 'text' : 'password'}
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) =>
              handleChange(setNewPassword, event.target.value)
            }
            aria-invalid={submitted && Boolean(passwordError)}
            aria-describedby={submitted && passwordError ? 'new-password-error' : undefined}
            disabled={saving}
            required
          />
          <PasswordToggle controls="new-password" visible={showNew} onToggle={() => setShowNew(v => !v)} />
          </div>
          <PasswordRules password={newPassword} />
          {submitted && passwordError && (
            <FieldError id="new-password-error">
              {passwordError}
            </FieldError>
          )}
        </div>

        <div className="field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <div className="password-field">
          <input
            id="confirm-password"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) =>
              handleChange(setConfirmation, event.target.value)
            }
            aria-invalid={submitted && Boolean(confirmationError)}
            aria-describedby={
              submitted && confirmationError
                ? 'confirm-password-error'
                : undefined
            }
            disabled={saving}
            required
          />
          <PasswordToggle controls="confirm-password" visible={showConfirm} onToggle={() => setShowConfirm(v => !v)} />
          </div>
          {submitted && confirmationError && (
            <FieldError id="confirm-password-error">
              {confirmationError}
            </FieldError>
          )}
        </div>

        <button className="btn btn-block" type="submit" disabled={saving}>
          {saving ? 'Updating password...' : 'Update password'}
        </button>
      </form>

      <div className="settings-list">
        <Link className="settings-action" to="/settings">
          Back to Settings
        </Link>
      </div>
    </main>
  )
}
