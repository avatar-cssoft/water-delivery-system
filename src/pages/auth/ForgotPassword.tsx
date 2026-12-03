import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { appPath } from '../../lib/navigation'
import { describeResetRequestError } from '../../lib/authErrors'
import { FieldError } from '../../components/Feedback'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    setError('')
    setMessage('')
    setLoading(true)

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          // Where the link in the email sends the user
          redirectTo: window.location.origin + appPath('/reset-password'),
        },
      )

      if (resetError) {
        setError(describeResetRequestError(resetError))
        document.getElementById('email')?.focus()
        return
      }

      // Same message whether or not the email has an account,
      // so strangers can't check who is registered.
      setMessage(
        'If an account exists for that email, we sent a link to reset your password. Check your inbox and spam folder.',
      )
      setEmail('')
    } catch (err) {
      setError(describeResetRequestError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page page-column auth login">
      <div className="form-card auth">
        <h1>Forgot your password?</h1>

        <p>Enter your email and we will send you a link to reset your password.</p>

        <form onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email">Email</label>

            <input
              id="email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'forgot-error' : undefined}
              required
            />
          </div>

          {error && <FieldError id="forgot-error">{error}</FieldError>}

          {message && <p role="status">{message}</p>}

          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Sending...' : 'Send reset link'}
          </button>
        </form>

        <p>
          <Link to="/login">Back to log in</Link>
        </p>
      </div>
    </main>
  )
}

export default ForgotPassword
