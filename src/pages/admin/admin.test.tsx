import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Admin from './admin'

const { loadOverview } = vi.hoisted(() => ({ loadOverview: vi.fn() }))

vi.mock('../../lib/api/auth', () => ({ getCurrentUserRole: () => Promise.resolve('admin') }))
vi.mock('../../lib/api/marketplace', () => ({ loadOverview: () => loadOverview() }))
vi.mock('../../lib/supabase', () => {
  const query = {
    select: () => query,
    eq: () => query,
    single: () => Promise.resolve({ data: { first_name: 'Test', last_name: 'Admin' }, error: null }),
  }
  return {
    supabase: {
      auth: { getUser: () => Promise.resolve({ data: { user: { id: 'admin-id' } }, error: null }) },
      from: () => query,
    },
  }
})

const renderAdmin = () => render(<MemoryRouter><Admin /></MemoryRouter>)

beforeEach(() => loadOverview.mockReset())

describe('Platform overview', () => {
  it('shows the live figures, the working modules and recent activity', async () => {
    loadOverview.mockResolvedValue({
      stats: { stations: { total: 3, active: 2 }, customers: 41, activeOrders: 5, riders: { total: 4, available: 3 } },
      activity: [{ id: 'audit-1', at: '2026-12-08T03:00:00Z', text: 'Order #7 moved to Delivered', orderId: 7 }],
    })
    renderAdmin()

    const stations = (await screen.findByRole('heading', { name: 'Registered stations' })).closest('article')!
    expect(await within(stations).findByText('3')).toBeInTheDocument()
    expect(within(stations).getByText('2 listed for customers')).toBeInTheDocument()
    expect(screen.getByText('41')).toBeInTheDocument()
    expect(screen.getByText('of 4 riders free now')).toBeInTheDocument()
    expect(screen.getByText('Order #7 moved to Delivered')).toBeInTheDocument()

    for (const [name, path] of [
      ['Water Stations', '/admin/stations'],
      ['Customers', '/admin/customers'],
      ['Rider Pool', '/admin/riders'],
      ['Transactions', '/admin/transactions'],
      ['Reports', '/admin/reports'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(`^${name}`) })).toHaveAttribute('href', path)
    }
    // Applications still needs its own table, so it stays planned.
    expect(screen.queryByRole('link', { name: /^Applications/ })).not.toBeInTheDocument()
    expect(screen.getByText('Planned')).toBeInTheDocument()
  })

  it('says which figures could not load', async () => {
    loadOverview.mockResolvedValue({
      stats: { stations: null, customers: 12, activeOrders: null, riders: null },
      activity: null,
    })
    renderAdmin()
    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(screen.getAllByText('Couldn’t load this figure')).toHaveLength(3)
    expect(screen.getByText('Activity couldn’t be loaded')).toBeInTheDocument()
  })
})
