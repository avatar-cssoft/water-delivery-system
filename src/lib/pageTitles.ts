const SITE = 'Avatar Water Delivery'

const TITLES: [RegExp, string][] = [
  [/^\/$/, 'Water delivery in Baguio'],
  [/^\/stations$/, 'Find a water station'],
  [/^\/login$/, 'Log in'],
  [/^\/register$/, 'Create an account'],
  [/^\/forgot-password$/, 'Forgot password'],
  [/^\/reset-password$/, 'Reset password'],
  [/^\/get-started$/, 'Get started'],
  [/^\/privacy$/, 'Privacy notice'],
  [/^\/account$/, 'My account'],
  [/^\/account\/address-logbook$/, 'Saved addresses'],
  [/^\/account\/change-password$/, 'Change password'],
  [/^\/settings$/, 'Settings'],
  [/^\/help$/, 'Help'],
  [/^\/accessibility$/, 'Accessibility'],
  [/^\/catalog$/, 'Products'],
  [/^\/cart$/, 'My cart'],
  [/^\/checkout$/, 'Checkout'],
  [/^\/orders$/, 'My orders'],
  [/^\/orders\/[^/]+\/track$/, 'Track order'],
  [/^\/employee$/, 'Staff home'],
  [/^\/employee\/orders$/, 'Orders'],
  [/^\/driver(\/.*)?$/, 'My deliveries'],
  [/^\/admin$/, 'Admin'],
  [/^\/admin\/orders$/, 'Manage orders'],
  [/^\/admin\/stations$/, 'Water stations'],
  [/^\/admin\/customers$/, 'Customers'],
  [/^\/admin\/riders$/, 'Rider pool'],
  [/^\/admin\/transactions$/, 'Transactions'],
  [/^\/admin\/reports$/, 'Reports'],
  [/^\/admin\/products$/, 'Manage products'],
  [/^\/admin\/employees(\/.*)?$/, 'Manage employees'],
]

/** The page title for a route, e.g. "Checkout | Avatar Water Delivery". */
export function titleForPath(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const match = TITLES.find(([pattern]) => pattern.test(path))
  return match ? `${match[1]} | ${SITE}` : `Page not found | ${SITE}`
}
