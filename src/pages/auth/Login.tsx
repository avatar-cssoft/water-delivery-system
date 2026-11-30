
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { appPath, customerLoginDestination, DEFAULT_CUSTOMER_DESTINATION } from '../../lib/navigation'
import { describeLoginError } from '../../lib/authErrors'
import { FieldError } from '../../components/Feedback'
import Wordmark from '../../components/Wordmark'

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
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (loginError) {
        setError(describeLoginError(loginError))
        document.getElementById('email')?.focus()
        return
      }

      // Retrieve the user's role and department
      const { data: profile, error: profileError } =
        await supabase
          .from('profiles')
          .select('role, department')
          .eq('id', data.user.id)
          .single()

      if (profileError || !profile) {
        setError('Unable to retrieve your account information.')
        await supabase.auth.signOut()
        return
      }

      // Redirect based on account role
      if (profile.role === 'admin') {
        window.location.href = appPath('/admin')
        return
      }

      // Separate Management and Delivery employees
      if (profile.role === 'employee') {

        // Management Department
        if (profile.department === 'Management') {
          window.location.href = appPath('/employee')
          return
        }

        // Delivery Department (Drivers)
        if (profile.department === 'Delivery') {
          window.location.href = appPath('/driver')
          return
        }

        // Department not recognized
        setError('Your employee department is not recognized.')
        await supabase.auth.signOut()
        return
      }

      // Customer account
      if (profile.role === 'customer' || profile.role === 'user') {
        window.location.href = appPath(destination)
        return
      }

      // Unknown role
      setError('Your account role is not recognized.')
      await supabase.auth.signOut()

    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page auth login">
      <Wordmark />
      <div className="form-card auth">
        <h1>Log in</h1>
        {destination !== DEFAULT_CUSTOMER_DESTINATION && (
          <p>{destination === '/checkout' ? 'Your cart is saved.' : 'Log in to view your orders.'}</p>
        )}

        <form onSubmit={handleLogin}>
          <div>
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
              placeholder="Enter your email address"
              required
            />
          </div>

          <div>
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
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                aria-controls="password"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(visible => !visible)}
              >
                <svg className="block" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>
          </div>

          <p>
            <Link to="/forgot-password">Forgot password?</Link>
          </p>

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
          Don't have an account?{' '}
          <Link to={destination === DEFAULT_CUSTOMER_DESTINATION ? '/register' : `/register?${new URLSearchParams({ next: destination })}`}>
            Register
          </Link>
        </p>
      </div>
    </main>
  )
}

export default Login
