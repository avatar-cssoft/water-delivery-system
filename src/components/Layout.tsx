import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Wordmark from './Wordmark'
import { supabase } from '../lib/supabase'
import { useNavRole } from './useNavRole'
import { useCartCount } from './useCartCount'
import { appPath } from '../lib/navigation'
import { clearSessionData } from '../lib/cart'
import { titleForPath } from '../lib/pageTitles'
import OfflineBanner from './OfflineBanner'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

const ICONS = {
  stations: <><path d="M4 10v10h16V10" /><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" /><path d="M10 20v-5h4v5" /></>,
  orders: <><circle cx="12" cy="12" r="9" /><path d="M12 6.8c1.9 2.4 3.3 4.3 3.3 6.1a3.3 3.3 0 0 1-6.6 0c0-1.8 1.4-3.7 3.3-6.1Z" /></>,
  account: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  login: <><path d="M14 4h5v16h-5" /><path d="M4 12h10M10 8l4 4-4 4" /></>,
  register: <><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" /></>,
  home: <><path d="M3 11l9-7 9 7" /><path d="M6 10v10h12V10" /></>,
  settings: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>,
}

export default function Layout() {
  const { role, department } = useNavRole()
  const cartCount = useCartCount()
  const { pathname } = useLocation()
  const [logoutProblem, setLogoutProblem] = useState('')

  const isAdminWorkspace =
  role === 'admin' &&
  (pathname === '/admin' || pathname.startsWith('/admin/'))

  // Each route gets its own title, so screen readers and tabs say where you are.
  useEffect(() => {
    document.title = titleForPath(pathname)
  }, [pathname])

  const handleLogout = async () => {
    setLogoutProblem('')
    let failed = false
    try {
      const { error } = await supabase.auth.signOut()
      failed = Boolean(error)
    } catch {
      failed = true
    }

    if (failed) {
      setLogoutProblem('We couldn’t log you out. Check your connection and try again. Until then, your account stays signed in on this device.')
      return
    }

    // The next person on a shared phone must not inherit the cart or saved details.
    clearSessionData()
    window.location.href = appPath('/')
  }

  // ROLE-BASED NAVIGATION

  const restricted =
  role === 'incomplete' ||
  role === 'unverified' ||
  role === 'error'

const signedIn = role !== 'checking' && role !== 'guest'
  // The cart lives in localStorage, so guests can fill it before logging in.
  const showCart = role === 'guest' || role === 'customer'
  // Guests, customers and a role that's still loading browse stations.
  const shopping = role === 'checking' || showCart
  // Staff and admins get their own dashboard as Home; the shop is for customers.
  const homePath =
    role === 'incomplete'
      ? '/get-started'
      : role === 'admin'
        ? '/admin'
        : role === 'employee'
          ? department === 'Delivery'
            ? '/driver'
            : '/employee'
          : '/'

  const link = (to: string, label: string, icon: ReactNode, end = false) => (
    <NavLink to={to} end={end}>
      <Icon>{icon}</Icon>
      {label}
    </NavLink>
  )

  // Hiding a link only tidies the nav; pages still check access themselves.
  return (
    <div className={`app-shell${isAdminWorkspace ? ' admin-workspace' : ''}`}>
      <a className="skip-link" href="#page-content">Skip to content</a>
      <header className="site-header">
        <nav className="site-nav" aria-label="Main">
          <Link className="brand" to={homePath}>
            <Wordmark alt="Avatar, home" />
          </Link>
          <div className="nav-links">
            {/* A bottom tab bar on phones, inline links on wider screens. */}

            <div className="nav-links nav-tabs">
              {restricted ? (
                <>
                  {role === 'incomplete' &&
                    link('/get-started', 'Complete account', ICONS.register)}
                </>
              ) : shopping ? (
                <>
                  {/* Guests have the landing page at /, so their station list lives at /stations. */}
                  {role === 'guest'
                    ? link('/stations', 'Stations', ICONS.stations)
                    : link('/', 'Stations', ICONS.stations, true)}

                  {role !== 'checking' &&
                    link('/orders', 'My orders', ICONS.orders)}

                  {role === 'customer' &&
                    link('/account', 'Account', ICONS.account)}

                  {role === 'guest' &&
                    link('/login', 'Log in', ICONS.login)}

                  {role === 'guest' &&
                    link('/register', 'Register', ICONS.register)}

                  {link('/settings', 'Settings', ICONS.settings)}
                </>
              ) : (
                <>
                  {link(homePath, 'Home', ICONS.home, true)}
                  {link('/account', 'Account', ICONS.account, true)}
                  {link('/settings', 'Settings', ICONS.settings)}
                </>
              )}
            </div>

            {signedIn && role !== 'error' && role !== 'unverified' && (
              <button className="nav-logout" type="button" onClick={handleLogout}>
                Logout
              </button>
            )}
            {showCart && (
              <NavLink
                to="/cart"
                className="nav-cart"
                aria-label={cartCount > 0 ? `Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Cart'}
              >
                <Icon>
                  <path d="M2 4h3l2.3 11h11.9l2-8H6" />
                  <circle cx="9" cy="19" r="1.25" /><circle cx="18" cy="19" r="1.25" />
                </Icon>
                <span className="nav-cart-label">Cart</span>
                {cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount}</span>}
              </NavLink>
            )}
          </div>
        </nav>
      </header>
      {/* A div, not <main>: some pages render their own <main>. */}
      <OfflineBanner />
      {logoutProblem && (
        <div className="notice notice-error">
          <p role="alert">{logoutProblem}</p>
          <button type="button" className="btn btn-secondary" onClick={() => void handleLogout()}>Try again</button>
        </div>
      )}
      <div className="main" id="page-content" tabIndex={-1}>
        <Outlet />
      </div>
      <footer className="site-footer">
        <div className="site-footer-content">
          <span>© {new Date().getFullYear()} Avatar</span>
          {!restricted && (
            <nav aria-label="Footer">
              <NavLink to={homePath}>Home</NavLink>
              {shopping && <NavLink to="/catalog">Products</NavLink>}
              <NavLink to="/settings">Settings</NavLink>
              <NavLink to="/help">Help</NavLink>
              <NavLink to="/privacy">Privacy</NavLink>
            </nav>
          )}
        </div>
      </footer>
    </div>
  )
}
