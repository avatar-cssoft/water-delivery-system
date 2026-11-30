import { isNetworkFailure } from './network'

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
