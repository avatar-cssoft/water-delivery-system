import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { LIMITS } from '../../lib/validation/register'
import { customerLoginDestination, customerLoginPath, DEFAULT_CUSTOMER_DESTINATION } from '../../lib/navigation'
import { describeSignUpError } from '../../lib/authErrors'
import { FieldError } from '../../components/Feedback'
import Wordmark from '../../components/Wordmark'

function Register() {
  const destination = customerLoginDestination(useLocation().search)
  const loginPath = destination === DEFAULT_CUSTOMER_DESTINATION ? '/login' : customerLoginPath(destination)
  const [email, setEmail] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [marketingOptIn, setMarketingOptIn] = useState(false)

  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (loading) return
    setError('')
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || cleanEmail.length > LIMITS.email.max || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.')
      document.getElementById('email')?.focus()
      return
    }
    if (!privacyAccepted) {
      setError('Please confirm you have read the privacy notice to create an account.')
      document.getElementById('privacyNotice')?.focus()
      return
    }
    setLoading(true)
    try {
      const redirectUrl = new URL(`${import.meta.env.BASE_URL}get-started`, window.location.origin)
      if (destination !== DEFAULT_CUSTOMER_DESTINATION) redirectUrl.searchParams.set('next', destination)
      const { error: signUpError } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: redirectUrl.href,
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

  return (
    <main className="page page-column auth register">
      <Wordmark />
      <div className="form-card auth">
        {sentEmail ? (
          <>
            <h1>Check your email</h1>
            <div role="status">
              <p>We've sent a verification link to:</p>
              <p><strong>{sentEmail}</strong></p>
              <p>Click the link to verify your email and continue setting up your account.</p>
            </div>
            <p>Didn't receive the email? Check your spam or junk folder.</p>
            <button className="btn btn-secondary btn-block" type="button" onClick={() => {
              setSentEmail('')
              setError('')
              setPrivacyAccepted(false)
              setMarketingOptIn(false)
            }}>Use a different email</button>
            <p><Link to={loginPath}>Back to Login</Link></p>
          </>
        ) : (
          <>
            <h1>Customer Registration</h1>
            <form onSubmit={handleRegister} noValidate>
              <div className="field">
                <label htmlFor="email">Email Address *</label>
                <input id="email" name="email" type="email" value={email}
                  onChange={e => setEmail(e.target.value)} autoComplete="email"
                  placeholder="Enter your email address" maxLength={LIMITS.email.max}
                  disabled={loading} required />
              </div>
              <fieldset>
                <legend>Privacy</legend>
                <div className="checkbox-field">
                  <input id="privacyNotice" name="privacyNotice" type="checkbox" required
                    checked={privacyAccepted} disabled={loading}
                    onChange={e => setPrivacyAccepted(e.target.checked)} />
                  <label htmlFor="privacyNotice">
                    I have read the <Link to="/privacy" target="_blank" rel="noreferrer">privacy notice</Link> and agree that Avatar uses my details to deliver my orders. *
                  </label>
                </div>
                <div className="checkbox-field">
                  <input id="marketingSms" name="marketingSms" type="checkbox"
                    checked={marketingOptIn} disabled={loading}
                    onChange={e => setMarketingOptIn(e.target.checked)} />
                  <label htmlFor="marketingSms">Text me promotions and offers. This is optional and you can turn it off any time.</label>
                </div>
              </fieldset>
              {error && <FieldError id="register-error">{error}</FieldError>}
              <button className="btn btn-block" type="submit" disabled={loading}>
                {loading ? 'Sending verification email...' : 'Register'}
              </button>
            </form>
            <p>Already have an account? <Link to={loginPath}>Log in</Link></p>
          </>
        )}
      </div>
    </main>
  )
}

export default Register
