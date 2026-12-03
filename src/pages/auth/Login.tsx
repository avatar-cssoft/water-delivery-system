
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getCurrentAccountState } from '../../lib/api/auth'
import { appPath, customerLoginDestination, DEFAULT_CUSTOMER_DESTINATION } from '../../lib/navigation'
import { describeAccountSetupProblem, describeLoginError } from '../../lib/authErrors'
import PasswordToggle from '../../components/PasswordToggle'
import { FieldError } from '../../components/Feedback'

function Login() {
  const { search } = useLocation()
  const destination = customerLoginDestination(search)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const submitLabel = destination === '/checkout' ? 'Log in to continue checkout' : 'Log in'
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  
const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault()

  setError('')
  setLoading(true)

  try {
    // Authenticate user
    const { error: loginError } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

    if (loginError) {
      setError(describeLoginError(loginError))
      document.getElementById('email')?.focus()
      return
    }

    // Check the authenticated user's account status
    const account = await getCurrentAccountState()

    // Authentication session is missing
    if (account.status === 'guest') {
      setError(describeAccountSetupProblem('unexpected'))
      return
    }

    // Email verification is required
    if (account.status === 'unverified') {
      setError('Please verify your email before logging in.')
      await supabase.auth.signOut()
      return
    }

    // Verified account with an incomplete profile
    if (account.status === 'incomplete') {
      const next =
        destination === DEFAULT_CUSTOMER_DESTINATION
          ? ''
          : `?${new URLSearchParams({ next: destination })}`

      window.location.href = appPath(`/get-started${next}`)
      return
    }

    // Account is complete
    const profile = account.profile

    // Administrator
    if (profile.role === 'admin') {
      window.location.href = appPath('/admin')
      return
    }

    // Separate Management and Delivery employees
    if (profile.role === 'employee') {
      if (profile.department === 'Management') {
        window.location.href = appPath('/employee')
        return
      }

      if (profile.department === 'Delivery') {
        window.location.href = appPath('/driver')
        return
      }

      // Department not recognized
      setError(describeAccountSetupProblem('department'))
      await supabase.auth.signOut()
      return
    }

    // Customer account
    if (profile.role === 'customer' || profile.role === 'user') {
      window.location.href = appPath(destination)
      return
    }

    // Unknown role
    setError(describeAccountSetupProblem('role'))
    await supabase.auth.signOut()

  } catch (error) {
    console.error('Login or account lookup failed:', error)
    setError(describeAccountSetupProblem('unexpected'))
  } finally {
    setLoading(false)
  }
}

  return (
    <main className="page auth login">
      <div className="form-card auth">
        <h1>Log in</h1>
        {destination !== DEFAULT_CUSTOMER_DESTINATION && (
          <p>{destination === '/checkout' ? 'Your cart is saved.' : 'Log in to view your orders.'}</p>
        )}

        <form onSubmit={handleLogin}>
          <div className="field">
            <label htmlFor="email">
              Email
            </label>

            <input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">
              Password
            </label>

            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <PasswordToggle controls="password" visible={showPassword} onToggle={() => setShowPassword(visible => !visible)} />
            </div>
          </div>

          <p><Link to="/forgot-password">Forgot password?</Link></p>

          {error && <FieldError id="login-error">{error}</FieldError>}

          <button
            className="btn btn-block"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Logging in...' : submitLabel}
          </button>
        </form>

        <p>
          Don’t have an account?{' '}
          <Link to={destination === DEFAULT_CUSTOMER_DESTINATION ? '/register' : `/register?${new URLSearchParams({ next: destination })}`}>
            Register
          </Link>
        </p>
      </div>
    </main>
  )
}

export default Login
