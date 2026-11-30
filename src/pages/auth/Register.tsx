import { useState, type ChangeEvent, type FormEvent, type InputHTMLAttributes } from 'react'
import { customerLoginDestination, customerLoginPath, DEFAULT_CUSTOMER_DESTINATION } from '../../lib/navigation'
import { FieldError } from '../../components/Feedback'
import Wordmark from '../../components/Wordmark'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { normalizeMobile } from '../../lib/validation/register'
import { describeSignUpError } from '../../lib/authErrors'

interface RegisterInput {
  firstName: string
  lastName: string
  middleInitial: string
  phone: string
  street: string
  barangay: string
  city: string
  province: string
  postalCode: string
  email: string
  password: string
  confirmPassword: string
}

const EMPTY: RegisterInput = {
  firstName: '',
  lastName: '',
  middleInitial: '',
  phone: '',
  street: '',
  barangay: '',
  city: '',
  province: '',
  postalCode: '',
  email: '',
  password: '',
  confirmPassword: '',
}

function Register() {
  const destination = customerLoginDestination(useLocation().search)
  const [values, setValues] = useState<RegisterInput>(EMPTY)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [fieldError, setFieldError] = useState<{ field: keyof RegisterInput; message: string } | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  // Separate from agreeing to the privacy notice: marketing texts are opt-in only.
  const [marketingOptIn, setMarketingOptIn] = useState(false)

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target

    setFieldError((current) => current?.field === name ? null : current)
    setValues((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (loading) return

    setError('')
    setMessage('')
    setFieldError(null)

    const form = e.currentTarget
    const reportFieldError = (field: keyof RegisterInput, message: string) => {
      setFieldError({ field, message })
      const control = form.elements.namedItem(field)
      if (control instanceof HTMLInputElement) control.focus()
    }
    const privacyBox = form.elements.namedItem('privacyNotice')

    const requiredFields: (keyof RegisterInput)[] = [
      'firstName',
      'lastName',
      'phone',
      'street',
      'barangay',
      'city',
      'province',
      'postalCode',
      'email',
      'password',
      'confirmPassword',
    ]

    for (const field of requiredFields) {
      if (!values[field].trim()) {
        reportFieldError(field, 'Please complete this field.')
        return
      }
    }

    const phone = normalizeMobile(values.phone)
    if (!phone) {
      reportFieldError('phone', 'Enter a valid Philippine mobile number.')
      return
    }

    if (!/^\d{4}$/.test(values.postalCode)) {
      reportFieldError('postalCode', 'Enter a valid 4-digit postal code.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      reportFieldError('email', 'Enter a valid email address.')
      return
    }

    if (values.password.length < 8) {
      reportFieldError('password', 'Password must be at least 8 characters.')
      return
    }

    if (values.password !== values.confirmPassword) {
      reportFieldError('confirmPassword', 'Passwords do not match.')
      return
    }

    if (privacyBox instanceof HTMLInputElement && !privacyBox.checked) {
      setError('Please confirm you have read the privacy notice to create an account.')
      privacyBox.focus()
      return
    }

    setLoading(true)

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          data: {
            first_name: values.firstName.trim(),
            last_name: values.lastName.trim(),
            middle_initial: values.middleInitial.trim(),
            full_name: `${values.firstName.trim()} ${values.lastName.trim()}`,
            phone,
            initial_address_source: 'customer_registration',
            street: values.street.trim(),
            barangay: values.barangay.trim(),
            city: values.city.trim(),
            province: values.province.trim(),
            postal_code: values.postalCode.trim(),
            marketing_sms_opt_in: marketingOptIn,
          },
        },
      })

      if (signUpError) {
        setError(describeSignUpError(signUpError))
        return
      }

      if (!data.user) {
        setError('Registration failed. Please try again.')
        return
      }

      setValues(EMPTY)
      setMarketingOptIn(false)
      setMessage(
        'Registration successful! Please check your email if confirmation is required, then log in.',
      )
    } catch (err) {
      setError(describeSignUpError(err))
    } finally {
      setLoading(false)
    }
  }

  // The label, control and message for one field; the message sits below the control.
  const field = (
    name: keyof RegisterInput,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement> = {},
    wide = false,
  ) => {
    const problem = fieldError?.field === name ? fieldError.message : ''
    const password = name === 'password' || name === 'confirmPassword'
    const input = (
      <input
        {...props}
        id={name}
        name={name}
        type={password ? (showPassword ? 'text' : 'password') : props.type}
        value={values[name]}
        onChange={handleChange}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? `${name}-error` : undefined}
      />
    )

    return (
      <div className={wide ? 'field field-wide' : 'field'}>
        <label htmlFor={name}>{label}</label>
        {name === 'password' ? (
          <div className="password-field">
            {input}
            <button
              type="button"
              aria-controls="password confirmPassword"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(visible => !visible)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M3 3l18 18" />}
              </svg>
            </button>
          </div>
        ) : input}
        {problem && <FieldError id={`${name}-error`}>{problem}</FieldError>}
      </div>
    )
  }

  return (
    <main className="page page-column auth register">
      <Wordmark />
      <div className="form-card auth">
        <h1>Customer Registration</h1>

        <form onSubmit={handleRegister} noValidate>
          <fieldset>
            <legend>Personal information</legend>
            {field('firstName', 'First Name *', { autoComplete: 'given-name', maxLength: 100, required: true })}
            {field('lastName', 'Last Name *', { autoComplete: 'family-name', maxLength: 100, required: true })}
            {field('middleInitial', 'Middle Initial', { autoComplete: 'additional-name', maxLength: 5 })}
            {field('phone', 'Mobile Number *', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+639XXXXXXXXX or 09XXXXXXXXX', maxLength: 20, required: true })}
          </fieldset>

          <fieldset>
            <legend>Delivery address</legend>
            {field('street', 'Street / House Number *', { autoComplete: 'address-line1', maxLength: 255, required: true }, true)}
            {field('barangay', 'Barangay *', { autoComplete: 'address-level3', maxLength: 100, required: true })}
            {field('city', 'City / Municipality *', { autoComplete: 'address-level2', maxLength: 100, required: true })}
            {field('province', 'Province *', { autoComplete: 'address-level1', maxLength: 100, required: true })}
            {field('postalCode', 'Postal Code *', { inputMode: 'numeric', autoComplete: 'postal-code', maxLength: 4, required: true })}
          </fieldset>

          <fieldset>
            <legend>Account</legend>
            {field('email', 'Email Address *', { type: 'email', autoComplete: 'email', maxLength: 255, required: true }, true)}
            {field('password', 'Password *', { autoComplete: 'new-password', minLength: 8, required: true })}
            {field('confirmPassword', 'Confirm Password *', { autoComplete: 'new-password', required: true })}
          </fieldset>

          <fieldset>
            <legend>Privacy</legend>
            <div className="checkbox-field">
              <input id="privacyNotice" name="privacyNotice" type="checkbox" required />
              <label htmlFor="privacyNotice">
                I have read the <Link to="/privacy" target="_blank" rel="noreferrer">privacy notice</Link> and agree that Avatar uses my details to deliver my orders. *
              </label>
            </div>
            <div className="checkbox-field">
              <input
                id="marketingSms"
                name="marketingSms"
                type="checkbox"
                checked={marketingOptIn}
                onChange={event => setMarketingOptIn(event.target.checked)}
              />
              <label htmlFor="marketingSms">Text me promotions and offers. This is optional and you can turn it off any time.</label>
            </div>
          </fieldset>

          {error && <FieldError id="register-error">{error}</FieldError>}
          {message && <p role="status">{message}</p>}

          <button className="btn btn-block" type="submit" disabled={loading}>
            {loading ? 'Creating Account...' : 'Register'}
          </button>
        </form>

        <p>
          Already have an account? <Link to={destination === DEFAULT_CUSTOMER_DESTINATION ? '/login' : customerLoginPath(destination)}>Log in</Link>
        </p>
      </div>
    </main>
  )
}

export default Register
