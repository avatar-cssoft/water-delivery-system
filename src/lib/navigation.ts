// Prefixes an app path with the deploy base (e.g. /water-delivery-system/ on
// GitHub Pages) so full-page redirects work outside the site root.
export function appPath(path: string): string {
  return import.meta.env.BASE_URL.replace(/\/$/, '') + path
}

export function navigateTo(path: string): void {
  window.location.assign(appPath(path))
}

// Where a customer lands after logging in when there's no ?next= to return to.
export const DEFAULT_CUSTOMER_DESTINATION = '/'

export function customerLoginPath(destination: string): string {
  return `/login?${new URLSearchParams({ next: destination })}`
}

export function customerLoginDestination(search: string): string {
  const next = new URLSearchParams(search).get('next')
  return next && /^\/(checkout|orders(?:\/[1-9]\d*\/track)?)$/.test(next) ? next : DEFAULT_CUSTOMER_DESTINATION
}
