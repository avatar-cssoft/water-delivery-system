import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { describePasswordUpdateError } from '../../lib/authErrors'
import { FieldError } from '../../components/Feedback'
import PasswordRules from '../../components/PasswordRules'
import PasswordToggle from '../../components/PasswordToggle'
import {
  PASSWORD_MAX_LENGTH,
  validateNewPassword,
  validatePasswordConfirmation,
} from '../../lib/validation/password'

function ResetPassword() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [checking, setChecking] = useState(true)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Clicking the email link signs the user in temporarily so they can
    // set a new password. Wait for that session before showing the form.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setReady(true)
        setChecking(false)
      }
    })

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true)
      setChecking(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')

    const validationError =
      validateNewPassword(password) ||
      validatePasswordConfirmation(password, confirmPassword)

    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      })

      if (updateError) {
        setError(describePasswordUpdateError(updateError))
        return
      }

      setSuccess(true)

      // Sign out so the user logs in again with the new password.
      await supabase.auth.signOut()
    } catch (err) {
      setError(describePasswordUpdateError(err))
    } finally {
      setLoading(false)
    }
  }

  if (checking) {
    return (
      <main className="page page-column auth login">
        <div className="form-card auth">
          <h1>Checking your reset link</h1>
          <p role="status">One moment while we confirm your link.</p>
        </div>
      </main>
    )
  }

  if (success) {
    return (
      <main className="page page-column auth login">
        <div className="form-card auth">
          <h1>Password updated</h1>
          <p role="status">Your password has been changed. You can now log in.</p>
          <Link className="btn btn-block" to="/login">Go to log in</Link>
        </div>
      </main>
    )
  }

  if (!ready) {
    return (
      <main className="page page-column auth login">
        <div className="form-card auth">
          <h1>Reset link expired</h1>
          <FieldError>This reset link is invalid or has expired.</FieldError>
          <p>Reset links stop working after a while, or once they have been used. Request a new one to continue.</p>
          <Link className="btn btn-block" to="/forgot-password">Request a new link</Link>
        </div>
      </main>
    )
  }

  const toggleVisible = () => setShowPassword((visible) => !visible)

  return (
    <main className="page page-column auth login">
      <div className="form-card auth">
        <h1>Reset your password</h1>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="new-password">New password</label>

            <div className="password-field">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={PASSWORD_MAX_LENGTH}
                autoComplete="new-password"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'reset-error' : undefined}
                required
              />
              <PasswordToggle controls="new-password" visible={showPassword} onToggle={toggleVisible} />
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password">Confirm new password</label>

            <div className="password-field">
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                maxLength={PASSWORD_MAX_LENGTH}
                autoComplete="new-password"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'reset-error' : undefined}
                required
              />
              <PasswordToggle controls="confirm-password" visible={showPassword} onToggle={toggleVisible} />
            </div>
          </div>

          <PasswordRules password={password} />

          {error && <FieldError id="reset-error">{error}</FieldError>}

          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Saving...' : 'Reset password'}
          </button>
        </form>
      </div>
    </main>
  )
}

export default ResetPassword
