import { isNetworkFailure } from './network'
import { primaryStation } from './stations'

type AuthErrorLike = { code?: string; message?: string; status?: number }

const asAuthError = (error: unknown): AuthErrorLike =>
  (typeof error === 'object' && error ? error : {}) as AuthErrorLike

/**
 * Sign-up answers must not reveal whether an email already has an account, so a taken
 * address gets the same wording as a successful request would lead to.
 */
export function describeSignUpError(error: unknown): string {
  const { code, status } = asAuthError(error)
  if (isNetworkFailure(error)) return 'We couldn’t reach the server. Check your connection and try again.'
  if (code === 'weak_password') return 'Choose a stronger password: at least 8 characters, and not a common one.'
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || status === 429) {
    return 'Too many attempts. Please wait a few minutes and try again.'
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Enter a valid email address.'
  // Includes user_already_exists, email_exists and anything we don't recognise.
  return 'We couldn’t create your account with those details. Check them and try again, or log in if you already registered.'
}

/** Login answers never say whether the email or the password was wrong. */
export function describeLoginError(error: unknown): string {
  const { code, status } = asAuthError(error)
  if (isNetworkFailure(error)) return 'We couldn’t reach the server. Check your connection and try again.'
  if (code === 'over_request_rate_limit' || status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  if (code === 'email_not_confirmed') return 'Please confirm your email first. Check your inbox for the link.'
  if (code !== 'invalid_credentials' && (!status || status >= 500 || !code)) {
    return 'We couldn’t log you in right now. Check your connection and try again.'
  }
  return 'The email or password is incorrect. Check both and try again.'
}

/** Setting a new password (reset link or finishing sign-up). Never shows backend text. */
export function describePasswordUpdateError(error: unknown): string {
  const { code, status } = asAuthError(error)
  if (isNetworkFailure(error)) return 'We couldn’t reach the server. Check your connection and try again.'
  if (code === 'weak_password') return 'Choose a stronger password: at least 8 characters, and not a common one.'
  if (code === 'same_password') return 'Choose a password you haven’t used before.'
  if (code === 'over_request_rate_limit' || status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  if (code === 'session_not_found' || code === 'not_authenticated' || status === 401) {
    return 'Your link has expired. Request a new one and try again.'
  }
  return 'We couldn’t save your password. Please try again.'
}

/** Asking for a reset link. The success message never confirms whether an account exists. */
export function describeResetRequestError(error: unknown): string {
  const { code, status } = asAuthError(error)
  if (isNetworkFailure(error)) return 'We couldn’t reach the server. Check your connection and try again.'
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || status === 429) {
    return 'Too many attempts. Please wait a few minutes and try again.'
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Enter a valid email address.'
  return 'We couldn’t send the reset link right now. Please try again.'
}

const stationContact = () =>
  primaryStation.phone ? `contact the station at ${primaryStation.phone}` : 'contact the station'

/** Sign-in worked but the account can't be sent anywhere. Each case says what to do next. */
export function describeAccountSetupProblem(kind: 'profile' | 'department' | 'role' | 'unexpected'): string {
  switch (kind) {
    case 'profile':
      return `We couldn’t load your account details. Try logging in again, or ${stationContact()} if it keeps happening.`
    case 'department':
      return `Your staff account isn’t set up for a department yet. Ask an admin to fix it, or ${stationContact()}.`
    case 'role':
      return `Your account isn’t set up for this app yet. Please ${stationContact()} so they can fix it.`
    default:
      return `Something went wrong while logging you in. Try again, or ${stationContact()} if it keeps happening.`
  }
}
