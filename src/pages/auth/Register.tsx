import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { LIMITS } from '../../lib/validation/register'
import { customerLoginDestination, customerLoginPath, DEFAULT_CUSTOMER_DESTINATION } from '../../lib/navigation'
import { describeSignUpError } from '../../lib/authErrors'
import { FieldError } from '../../components/Feedback'

// Registration step 1: email only. The emailed link opens /get-started, where the
// customer adds their name and password.
function Register() {
  const destination = customerLoginDestination(useLocation().search)
  const loginLink = destination === DEFAULT_CUSTOMER_DESTINATION ? '/login' : customerLoginPath(destination)
  const [email, setEmail] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // Separate from agreeing to the privacy notice: marketing texts are opt-in only.
  const [marketingOptIn, setMarketingOptIn] = useState(false)

  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (loading) return

    setError('')
    const form = e.currentTarget
    const cleanEmail = email.trim().toLowerCase()

    if (
      !cleanEmail ||
      cleanEmail.length > LIMITS.email.max ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      setError(cleanEmail ? 'Enter a valid email address.' : 'Email address is required.')
      document.getElementById('email')?.focus()
      return
    }

    const privacyBox = form.elements.namedItem('privacyNotice')

    if (!(privacyBox instanceof HTMLInputElement) || !privacyBox.checked) {
      setError('Please confirm you have read the privacy notice to create an account.')

      if (privacyBox instanceof HTMLInputElement) {
        privacyBox.focus()
      }

      return
    }

    setLoading(true)

    try {
      const redirectUrl = new URL(
        `${import.meta.env.BASE_URL}get-started`,
        window.location.origin,
      )

      if (destination !== DEFAULT_CUSTOMER_DESTINATION) {
        redirectUrl.searchParams.set('next', destination)
      }

      const { error: signUpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectUrl.href,
          // Read by the profile trigger when the account is completed.
          data: { marketing_sms_opt_in: marketingOptIn },
        },
      })

      if (signUpError) {
        setError(describeSignUpError(signUpError))
        return
      }

      setSentEmail(cleanEmail)
    } catch (err) {
      setError(describeSignUpError(err))
    } finally {
      setLoading(false)
    }
  }

  if (sentEmail) {
    return (
      <main className="page page-column auth register">
        <div className="form-card auth">
          <h1>Check your email</h1>

          <div role="status">
            <p>We’ve sent a verification link to <strong>{sentEmail}</strong>.</p>
            <p>Open the link to verify your email and finish setting up your account.</p>
          </div>

          <p>Didn’t receive it? Check your spam or junk folder.</p>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              setSentEmail('')
              setError('')
              setMarketingOptIn(false)
            }}
          >
            Use a different email
          </button>

          <p>
            <Link to={loginLink}>Back to log in</Link>
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="page page-column auth register">
      <div className="form-card auth">
        <h1>Create an account</h1>
        <p>Enter your email. We’ll send a link to verify it, then you’ll add your name and password.</p>
        <ol className="auth-steps" aria-label="Sign-up steps">
          <li aria-current="step">1 · Email</li>
          <li>2 · Verify</li>
          <li>3 · Name and password</li>
        </ol>

        <form onSubmit={handleRegister} noValidate>
          <div className="field field-wide">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={LIMITS.email.max}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'register-error' : undefined}
              disabled={loading}
              required
            />
          </div>

          <fieldset>
            <legend>Privacy</legend>
            <div className="checkbox-field">
              <input
                id="privacyNotice"
                name="privacyNotice"
                type="checkbox"
                disabled={loading}
                required
              />
              <label htmlFor="privacyNotice">
                I have read the <Link to="/privacy" target="_blank" rel="noreferrer">privacy notice</Link> and agree that Avatar uses my details to deliver my orders.
              </label>
            </div>
            <div className="checkbox-field">
              <input
                id="marketingSms"
                name="marketingSms"
                type="checkbox"
                checked={marketingOptIn}
                disabled={loading}
                onChange={(event) => setMarketingOptIn(event.target.checked)}
              />
              <label htmlFor="marketingSms">Text me offers once I add a phone number (optional). You can turn this off any time in Settings.</label>
            </div>
          </fieldset>

          {error && <FieldError id="register-error">{error}</FieldError>}

          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Sending verification email...' : 'Send verification link'}
          </button>
        </form>

        <p>
          Already have an account? <Link to={loginLink}>Log in</Link>
        </p>
      </div>
    </main>
  )
}

export default Register
