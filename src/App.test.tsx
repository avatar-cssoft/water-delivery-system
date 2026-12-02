
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from './lib/api/products'
import App from './App'

const getProducts = vi.fn<() => Promise<Product[]>>()
const getCurrentUserRole = vi.fn<
  () => Promise<string | null>
>()
const getCurrentUserProfile = vi.fn<
  () => Promise<{ role: string; department: string | null } | null>
>()
const { getUser, getProfile } = vi.hoisted(() => ({
  getUser: vi.fn(),
  getProfile: vi.fn(),
}))

vi.mock('./lib/api/auth', () => ({
  getCurrentUserProfile: () => getCurrentUserProfile(),
  getCurrentUserRole: () => getCurrentUserRole(),
}))

vi.mock('./lib/api/products', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/api/products')>()
  return {
    ...actual,
    getProducts: () => getProducts(),
    subscribeToProducts: () => () => {},
  }
})

// Every auth listener (the nav's and the pages'), so tests can sign in or out without a reload.
const authListeners = new Set<(event: string) => void>()
const authChange = (event: string) => authListeners.forEach((listener) => listener(event))

// Pages that query Supabase directly get an empty result, and nobody is signed in.
vi.mock('./lib/supabase', () => {
  const empty = { data: [], error: null }
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve(empty),
    single: () => getProfile(),
  }
  return {
    supabase: {
      from: () => query,
      rpc: () => Promise.resolve(empty),
      auth: {
        getSession: () => Promise.resolve({ data: { session: null }, error: null }),
        getUser,
        signOut: () => Promise.resolve({ error: null }),
        onAuthStateChange: (callback: (event: string) => void) => {
          authListeners.add(callback)
          return { data: { subscription: { unsubscribe: () => authListeners.delete(callback) } } }
        },
      },
    },
  }
})

const product: Product = {
  id: 1,
  name: 'Round gallon refill',
  description: null,
  price: 30,
  stock: 12,
  containerSize: '5 gal',
  available: true,
}

function renderAt(path: string) {
  window.history.pushState({}, '', path)
  render(<App />)
}

function mainNav() {
  return screen.getByRole('navigation', { name: 'Main' })
}

function footerNav() {
  return screen.getByRole('navigation', { name: 'Footer' })
}

function setProfile(role: string | null, department: string | null = null) {
  getCurrentUserProfile.mockResolvedValue(
    role === null ? null : { role, department },
  )
}

beforeEach(() => {
  localStorage.clear()
  getProducts.mockReset()
  getProducts.mockResolvedValue([product])
  getCurrentUserProfile.mockReset()
  setProfile(null)
  getCurrentUserRole.mockReset()
  getCurrentUserRole.mockResolvedValue('employee')
  getUser.mockReset()
  getUser.mockResolvedValue({ data: { user: null }, error: null })
  getProfile.mockReset()
  getProfile.mockResolvedValue({ data: null, error: null })
})

// Nav link names in order, once the role has loaded.
async function navLinks() {
  const nav = mainNav()
  await within(nav).findByRole('link', { name: /Log in|Account/ })
  return within(nav)
    .getAllByRole('link')
    // The wordmark links home too, but it isn't one of the nav's pages.
    .filter((link) => !link.classList.contains('brand'))
    .map((link) => link.textContent)
}

describe('App routes (signed-out guest)', () => {
  it('shows the landing page and nav at /', async () => {
    renderAt('/')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Water refills from a station near you.',
      }),
    ).toBeInTheDocument()
    expect(
      within(footerNav()).getByRole('link', { name: 'Products' }),
    ).toHaveAttribute('href', '/catalog')
    expect(
      within(mainNav()).getByRole('link', { name: 'Stations' }),
    ).toHaveAttribute('href', '/stations')
    const page = within(screen.getByRole('main'))
    for (const link of page.getAllByRole('link', { name: 'Order water' })) {
      expect(link).toHaveAttribute('href', '/stations')
    }
    expect(page.getByRole('link', { name: /Shop this station/ })).toHaveAttribute('href', '/catalog')
    // Placeholder shops are labelled, can't be opened, and first-time visitors see no Reorder.
    expect(page.getAllByText('Sample')).toHaveLength(3)
    expect(page.getAllByText('Not taking orders')).toHaveLength(3)
    expect(page.queryByText(/Reorder/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Log in' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['/login', 'Log in'],
    ['/register', 'Create an account'],
    ['/settings', 'Settings'],
    ['/accessibility', 'Accessibility'],
    ['/stations', 'Find your water station'],
    ['/cart', 'My cart'],
    ['/checkout', 'Checkout'],
  ])('shows %s inside the layout', async (path, heading) => {
    renderAt(path)
    expect(mainNav()).toBeInTheDocument()
    expect(footerNav()).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: heading }),
    ).toBeInTheDocument()
  })

  it.each([
    '/admin',
    '/admin/products',
    '/admin/orders',
    '/admin/employees',
    '/admin/employees/add',
    '/admin/employees/edit',
  ])('redirects guests from %s to login', async (path) => {
    renderAt(path)

    expect(
      await screen.findByRole('heading', { name: 'Log in' }),
    ).toBeInTheDocument()

    expect(window.location.pathname).toBe('/login')

    expect(mainNav()).toBeInTheDocument()
    expect(footerNav()).toBeInTheDocument()

    expect(
      screen.queryByRole('navigation', {
        name: 'Platform administration',
      }),
    ).not.toBeInTheDocument()
  })

  it.each([
    'user',
    'customer',
    'employee',
    'rider',
  ])('prevents a signed-in %s from accessing admin products', async (role) => {
    setProfile(role)

    renderAt('/admin/products')

    await waitFor(() => {
      expect(window.location.pathname).not.toMatch(/^\/admin(?:\/|$)/)
    })

    expect(
      screen.queryByRole('navigation', {
        name: 'Platform administration',
      }),
    ).not.toBeInTheDocument()
  })

  it('allows an administrator to access the platform overview', async () => {
    setProfile('admin')
    getCurrentUserRole.mockResolvedValue('admin')

    getUser.mockResolvedValue({
      data: { user: { id: 'admin-id' } },
      error: null,
    })

    getProfile.mockResolvedValue({
      data: {
        first_name: 'Test',
        last_name: 'Admin',
        role: 'admin',
      },
      error: null,
    })

    renderAt('/admin')

    expect(
      await screen.findByRole('heading', {
        name: 'Platform Overview',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('Welcome back, Test Admin!'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('navigation', {
        name: 'Platform administration',
      }),
    ).toBeInTheDocument()

    expect(window.location.pathname).toBe('/admin')
  })

  it('allows an administrator to access admin products', async () => {
    setProfile('admin')
    getCurrentUserRole.mockResolvedValue('admin')

    getUser.mockResolvedValue({
      data: { user: { id: 'admin-id' } },
      error: null,
    })

    getProfile.mockResolvedValue({
      data: {
        first_name: 'Test',
        last_name: 'Admin',
        role: 'admin',
      },
      error: null,
    })

    renderAt('/admin/products')

    expect(
      await screen.findByRole('heading', {
        name: 'Products',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('navigation', {
        name: 'Platform administration',
      }),
    ).toBeInTheDocument()

    expect(window.location.pathname).toBe('/admin/products')
  })

  it('keeps the typed password when toggling visibility during checkout login', () => {
    renderAt('/login?next=/checkout')
    expect(screen.getByText('Your cart is saved.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log in to continue checkout' })).toBeInTheDocument()
    const password = screen.getByLabelText('Password', { exact: true })
    fireEvent.change(password, { target: { value: 'example' } })
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveValue('example')
  })

  it('preserves checkout through registration and focuses the missing email', () => {
    renderAt('/login?next=/checkout')
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Register' }))
    const page = within(screen.getByRole('main'))
    fireEvent.click(page.getByRole('button', { name: 'Send verification link' }))
    expect(page.getByLabelText(/Email Address/i)).toHaveFocus()
    fireEvent.click(page.getByRole('link', { name: 'Log in' }))
    expect(screen.getByRole('button', { name: 'Log in to continue checkout' })).toBeInTheDocument()
  })

  it('sends the old Customer Home to Home, with the station and customer shortcuts', async () => {
    setProfile('user')
    renderAt('/customerHome')

    expect(window.location.pathname).toBe('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Find your water station' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Shop this station/ }),
    ).toHaveAttribute('href', '/catalog')

    const shortcuts = await screen.findByRole('navigation', {
      name: 'Your shortcuts',
    })
    expect(
      within(shortcuts).getByRole('link', { name: 'Saved addresses' }),
    ).toHaveAttribute('href', '/account/address-logbook')
    expect(
      within(shortcuts).getByRole('link', { name: 'Settings' }),
    ).toHaveAttribute('href', '/settings')
  })

  it('shows footer navigation and copyright', () => {
    renderAt('/')
    expect(
      within(footerNav()).getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('href', '/')
    // Guests can browse the shop, so the footer links to it.
    expect(
      within(footerNav()).getByRole('link', { name: 'Products' }),
    ).toHaveAttribute('href', '/catalog')
    expect(
      screen.getByText(`© ${new Date().getFullYear()} Avatar`),
    ).toBeInTheDocument()
  })

  it('lets visitors access Accessibility but gates Address Logbook', async () => {
    renderAt('/settings')

    expect(
      screen.queryByRole('link', { name: 'Address Logbook' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Change Password' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Accessibility' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Accessibility' }))
    expect(
      screen.getByRole('heading', { name: 'Accessibility' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Back to Settings' }),
    ).toHaveClass('settings-action')
  })

  it('shows the Change Password link only to signed-in users', async () => {
    setProfile('user')
    renderAt('/settings')

    expect(
      await screen.findByRole('link', { name: 'Change Password' }),
    ).toHaveAttribute('href', '/account/change-password')
  })

  it('applies and saves accessibility choices across the app', async () => {
    renderAt('/accessibility')

    fireEvent.click(screen.getByRole('radio', { name: /Light/ }))
    fireEvent.click(screen.getByRole('radio', { name: /Extra large/ }))

    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(document.documentElement).toHaveAttribute(
      'data-text-size',
      'extra-large',
    )
    expect(localStorage.getItem('accessibility-theme')).toBe('light')
    expect(localStorage.getItem('accessibility-text-size')).toBe('extra-large')

    await within(mainNav()).findByRole('link', { name: 'Log in' })
    fireEvent.click(within(mainNav()).getByRole('link', { name: 'Stations' }))

    expect(
      await screen.findByRole('heading', { name: 'Find your water station' }),
    ).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(document.documentElement).toHaveAttribute(
      'data-text-size',
      'extra-large',
    )
  })

  it('restores accessibility choices saved on this device', () => {
    localStorage.setItem('accessibility-theme', 'light')
    localStorage.setItem('accessibility-text-size', 'large')

    renderAt('/accessibility')

    expect(screen.getByRole('radio', { name: /Light/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /^Large/ })).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(document.documentElement).toHaveAttribute('data-text-size', 'large')
  })

  it('does not expose Address Logbook to guests who open its URL directly', async () => {
    renderAt('/account/address-logbook')
    expect(
      await screen.findByText(
        'You must sign in to access the Address Logbook.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Add Address' }),
    ).not.toBeInTheDocument()
  })

  it('shows Address Logbook and its back-to-account link for signed-in users', async () => {
    setProfile('user')
    getUser.mockResolvedValue({ data: { user: { id: 'user-id' } }, error: null })
    getProfile.mockResolvedValue({
      data: { id: 'user-id', role: 'user' },
      error: null,
    })
    renderAt('/settings')

    fireEvent.click(
      await screen.findByRole('link', { name: 'Address Logbook' }),
    )
    expect(
      await screen.findByRole('button', { name: 'Add Address' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Back to Settings/ }),
    ).toHaveAttribute('href', '/settings')
  })

  it.each([
    '/account',
    '/employee',
    '/employee/orders',
    '/admin',
    '/admin/employees',
    '/admin/employees/add',
    '/admin/employees/edit',
  ])('routes %s to a page (not the not-found page)', (path) => {
    renderAt(path)
    expect(mainNav()).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'This page isn’t here' }),
    ).not.toBeInTheDocument()
  })

  it('sends Delivery employees from the employee dashboard to the Driver Dashboard', async () => {
    setProfile('employee', 'Delivery')
    renderAt('/employee')

    expect(
      await screen.findByRole('heading', { name: 'Driver Dashboard' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe('/driver')
  })

  it('allows Delivery employees to open the Driver Dashboard directly', async () => {
    setProfile('employee', 'Delivery')
    renderAt('/driver')

    expect(
      await screen.findByRole('heading', { name: 'Driver Dashboard' }),
    ).toBeInTheDocument()
    expect(window.location.pathname).toBe('/driver')
  })

  it('redirects guests away from the Driver Dashboard', async () => {
    renderAt('/driver')

    await waitFor(() => expect(window.location.pathname).toBe('/login'))
  })

  it('keeps Management employees on the employee dashboard', async () => {
    setProfile('employee', 'Management')
    getUser.mockResolvedValue({
      data: { user: { id: 'management-employee' } },
      error: null,
    })
    getProfile.mockResolvedValue({
      data: {
        first_name: 'Morgan',
        last_name: 'Manager',
        department: 'Management',
      },
      error: null,
    })
    renderAt('/employee')

    expect(
      await screen.findByText('Manage customer orders and deliveries here.'),
    ).toBeInTheDocument()
  })

  it('shows the product catalog at /catalog to a customer', async () => {
    setProfile('customer')
    renderAt('/catalog')
    expect(
      await screen.findByText('Round gallon refill'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Avatar Water Station',
      }),
    ).toBeInTheDocument()
  })

  it.each([
    ['/products', '/catalog'],
    ['/customer', '/'],
    ['/rider', '/employee'],
  ])('sends the old path %s to %s', (oldPath, newPath) => {
    renderAt(oldPath)
    expect(window.location.pathname).toBe(newPath)
  })

  it.each([
    ['admin', null, '/admin'],
    ['employee', null, '/employee'],
    ['employee', 'Delivery', '/driver'],
  ])('sends a signed-in %s away from the shop', async (role, department, dashboard) => {
    setProfile(role, department)
    renderAt('/catalog')
    await waitFor(() => expect(window.location.pathname).toBe(dashboard))
  })

  it('shows the not-found page for an unknown path', () => {
    renderAt('/no-such-page')
    expect(
      screen.getByRole('heading', { name: 'This page isn’t here' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Back to stations' }),
    ).toHaveAttribute('href', '/stations')
  })
})

describe('Nav links by role', () => {
  it('shows guests only public navigation pages', async () => {
    renderAt('/')
    expect(await navLinks()).toEqual([
      'Stations',
      'My orders',
      'Log in',
      'Register',
      'Settings',
      'Cart',
    ])
    expect(
      screen.queryByRole('button', { name: 'Logout' }),
    ).not.toBeInTheDocument()
  })

  const customerLinks = ['Stations', 'My orders', 'Account', 'Settings', 'Cart']
  // Staff and admins don't shop, so they get no Products or Cart.
  const staffLinks = ['Home', 'Account', 'Settings']

  it.each([
    ['user', customerLinks],
    ['customer', customerLinks],
    ['employee', staffLinks],
    ['rider', staffLinks],
    ['admin', staffLinks],
  ])('shows a signed-in %s their pages, Account and Logout', async (role, links) => {
    setProfile(role)
    renderAt('/')
    await within(mainNav()).findByRole('button', { name: 'Logout' })
    expect(await navLinks()).toEqual(links)
    expect(
      screen.getByRole('button', { name: 'Logout' }),
    ).toBeInTheDocument()
  })

  it.each([
    ['user', '/'],
    ['customer', '/'],
    ['employee', '/employee'],
    ['rider', '/employee'],
    ['admin', '/admin'],
    [null, '/stations'],
  ])('points Home at the right page for a %s', async (role, path) => {
    setProfile(role)
    renderAt('/')
    await navLinks()
    if (role !== null) await within(mainNav()).findByRole('button', { name: 'Logout' })
    // Customers and guests know Home as the Stations tab.
    expect(
      within(mainNav()).getByRole('link', { name: /^(Home|Stations)$/ }),
    ).toHaveAttribute('href', path)
  })

  it('points Home to the Driver Dashboard for Delivery employees', async () => {
    setProfile('employee', 'Delivery')
    renderAt('/')
    await within(mainNav()).findByRole('button', { name: 'Logout' })

    expect(
      within(mainNav()).getByRole('link', { name: 'Home' }),
    ).toHaveAttribute('href', '/driver')
  })

  it('switches to the signed-in links after signing in without a reload', async () => {
    renderAt('/register')
    expect(await navLinks()).toEqual([
      'Stations',
      'My orders',
      'Log in',
      'Register',
      'Settings',
      'Cart',
    ])

    setProfile('user')
    act(() => authChange('SIGNED_IN'))

    expect(
      await within(mainNav()).findByRole('link', { name: 'Account' }),
    ).toBeInTheDocument()
    expect(await navLinks()).toEqual(['Stations', 'My orders', 'Account', 'Settings', 'Cart'])
  })

  it('switches back to the guest links after signing out elsewhere', async () => {
    setProfile('admin')
    renderAt('/')
    await within(mainNav()).findByRole('button', { name: 'Logout' })
    expect(await navLinks()).toEqual(['Home', 'Account', 'Settings'])

    setProfile(null)
    act(() => authChange('SIGNED_OUT'))

    expect(
      await within(mainNav()).findByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument()
    expect(await navLinks()).toEqual([
      'Stations',
      'My orders',
      'Log in',
      'Register',
      'Settings',
      'Cart',
    ])
  })

  it('shows only Account and Logout when the role can not be loaded', async () => {
    getCurrentUserProfile.mockRejectedValue(new Error('network down'))
    renderAt('/')
    await within(mainNav()).findByRole('button', { name: 'Logout' })
    expect(await navLinks()).toEqual(['Home', 'Account', 'Settings'])
    expect(
      screen.getByRole('button', { name: 'Logout' }),
    ).toBeInTheDocument()
  })
})
