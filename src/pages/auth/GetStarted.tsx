
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { LIMITS, validateName } from '../../lib/validation/register'
import { validateNewPassword } from '../../lib/validation/password'
import PasswordRules from '../../components/PasswordRules'
import PasswordToggle from '../../components/PasswordToggle'
import { FieldError } from '../../components/Feedback'
import { describePasswordUpdateError } from '../../lib/authErrors'
import { customerLoginDestination, appPath } from '../../lib/navigation'

function GetStarted() {
  const navigate = useNavigate()
  const destination = customerLoginDestination(useLocation().search)

  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [checking, setChecking] = useState(true)
  const [verified, setVerified] = useState(false)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const firstNameResult = validateName(firstName, 'First name')
  const lastNameResult = validateName(lastName, 'Last name')
  const passwordError = validateNewPassword(password)

  useEffect(() => {
    let active = true

    async function checkAccount() {
      try {
        const { data: { user }, error: authError } =
          await supabase.auth.getUser()

        if (!active) return

        if (authError || !user || !user.email_confirmed_at) {
          setError('Please verify your email address first.')
          return
        }

        const { data: profile, error: profileError } =
          await supabase
            .from('profiles')
            .select('role, department')
            .eq('id', user.id)
            .maybeSingle()

        if (!active) return

        if (profileError) {
          setError('Unable to check your account information.')
          return
        }

        // Existing accounts do not need to register again.
        if (profile) {
          if (profile.role === 'admin') {
            navigate('/admin', { replace: true })
          } else if (profile.role === 'employee') {
            navigate(
              profile.department === 'Delivery'
                ? '/driver'
                : '/employee',
              { replace: true },
            )
          } else if (
            profile.role === 'customer' ||
            profile.role === 'user'
          ) {
            navigate(destination, { replace: true })
          } else {
            setError('Your account role is not recognized.')
          }

          return
        }

        setEmail(user.email ?? '')
        setVerified(true)

      } catch {
        if (active) {
          setError('Unable to verify your account. Please try again.')
        }
      } finally {
        if (active) setChecking(false)
      }
    }

    void checkAccount()

    return () => {
      active = false
    }
  }, [navigate, destination])

  const handleCompleteSignup = async (
    e: FormEvent<HTMLFormElement>,
  ) => {
    e.preventDefault()

    if (loading || !verified) return

    setSubmitted(true)
    setError('')

    if (
      firstNameResult.error ||
      lastNameResult.error ||
      passwordError
    ) {
      return
    }

    setLoading(true)

    try {
      // Set the password before creating the profile.
      const { error: passwordUpdateError } =
        await supabase.auth.updateUser({
          password,
        })

      if (passwordUpdateError) {
        setError(describePasswordUpdateError(passwordUpdateError))
        return
      }

      // Create the customer profile through the database function.
      const { error: signupError } =
        await supabase.rpc('complete_signup', {
          p_first_name: firstNameResult.value,
          p_last_name: lastNameResult.value,
        })

      if (signupError) {
        setError(
          'Unable to complete your account. Please try again.',
        )
        return
      }

      // Reload the application so the navigation recognizes
      // the newly created customer profile.
      window.location.replace(
        new URL(
          appPath(destination),
          window.location.origin,
        ).href,
      )

    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (checking) {
    return (
      <main className="page page-column auth login">
        <div className="form-card auth">
          <h1>Verifying your email</h1>
          <p role="status">One moment while we check your link.</p>
        </div>
      </main>
    )
  }

  if (!verified) {
    return (
      <main className="page page-column auth login">
        <div className="form-card auth">
          <h1>We couldn’t verify your email</h1>

          {error && <FieldError>{error}</FieldError>}

          <p>
            Open the verification link from the email we sent you, on this device. Links
            stop working after a while or once used, so you may need to request a new one.
          </p>

          <Link className="btn btn-block" to="/register">Back to registration</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="page page-column auth login">
      <div className="form-card auth">
        <h1>Finish your account</h1>

        <p>
          Your email address <strong>{email}</strong> is verified. Add your name and
          create a password to finish.
        </p>
        <ol className="auth-steps" aria-label="Sign-up steps">
          <li>1 · Email</li>
          <li>2 · Verify</li>
          <li aria-current="step">3 · Name and password</li>
        </ol>

        <form onSubmit={handleCompleteSignup} noValidate>
          <div>
            <label htmlFor="firstName">First name</label>

            <input
              id="firstName"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="given-name"
              maxLength={LIMITS.name.max}
              disabled={loading}
              aria-invalid={submitted && firstNameResult.error ? true : undefined}
              aria-describedby={submitted && firstNameResult.error ? 'first-name-error' : undefined}
              required
            />

            {submitted && firstNameResult.error && (
              <FieldError id="first-name-error">{firstNameResult.error}</FieldError>
            )}
          </div>

          <div>
            <label htmlFor="lastName">Last name</label>

            <input
              id="lastName"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              autoComplete="family-name"
              maxLength={LIMITS.name.max}
              disabled={loading}
              aria-invalid={submitted && lastNameResult.error ? true : undefined}
              aria-describedby={submitted && lastNameResult.error ? 'last-name-error' : undefined}
              required
            />

            {submitted && lastNameResult.error && (
              <FieldError id="last-name-error">{lastNameResult.error}</FieldError>
            )}
          </div>

          <div>
            <label htmlFor="password">Password</label>

            <div className="password-field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                disabled={loading}
                aria-invalid={submitted && passwordError ? true : undefined}
                aria-describedby={submitted && passwordError ? 'password-error' : undefined}
                required
              />
              <PasswordToggle
                controls="password"
                visible={showPassword}
                onToggle={() => setShowPassword((visible) => !visible)}
              />
            </div>

            <PasswordRules password={password} />

            {submitted && passwordError && (
              <FieldError id="password-error">{passwordError}</FieldError>
            )}
          </div>

          {error && <FieldError id="signup-error">{error}</FieldError>}

          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Creating your account...' : 'Complete registration'}
          </button>
        </form>
      </div>
    </main>
  )
}

export default GetStarted
