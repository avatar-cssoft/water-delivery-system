import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { buildReport, toTransactions, type CustomerSummary, type RiderSummary } from '../../lib/api/marketplace'
import Customers from './Customers'
import Riders from './Riders'
import Transactions from './Transactions'
import Reports from './Reports'

const api = vi.hoisted(() => ({
  listCustomers: vi.fn(),
  listCustomerOrders: vi.fn(),
  listRiders: vi.fn(),
  listTransactions: vi.fn(),
  loadReport: vi.fn(),
}))
const { downloadCsv } = vi.hoisted(() => ({ downloadCsv: vi.fn() }))

vi.mock('../../lib/supabase', () => ({ supabase: {} }))
vi.mock('../../lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/download')>()),
  downloadCsv,
}))
vi.mock('../../lib/api/marketplace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/marketplace')>()),
  ...api,
}))

const customer = (overrides: Partial<CustomerSummary>): CustomerSummary => ({
  id: 'c', name: 'Someone', phone: null, address: null, joined: '2026-11-01T00:00:00Z',
  orders: 0, activeOrders: 0, delivered: 0, cancelled: 0, spent: 0, lastOrder: null, deletionRequested: false,
  ...overrides,
})

const rider = (overrides: Partial<RiderSummary>): RiderSummary => ({
  id: 'r', name: 'Rider', phone: null, kind: 'employee', joined: null,
  active: 0, delivered: 0, cancelled: 0, total: 0, lastAssigned: null, available: true,
  ...overrides,
})

const renderWithRouter = (element: React.ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>)

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset())
  downloadCsv.mockReset()
})

describe('Admin customers', () => {
  beforeEach(() => {
    api.listCustomers.mockResolvedValue([
      customer({ id: 'a', name: 'Ana Cruz', phone: '+639171234567', orders: 3, activeOrders: 1, delivered: 2, spent: 180, lastOrder: '2026-12-03T00:00:00Z' }),
      customer({ id: 'b', name: 'Ben Reyes', deletionRequested: true }),
    ])
    api.listCustomerOrders.mockResolvedValue([
      { id: 9, order_reference: 'WD-9', order_date: '2026-12-03T00:00:00Z', status: 'pending', total_amount: 60, delivery_address: '1 Road' },
    ])
  })

  it('shows totals, filters and searches customers', async () => {
    renderWithRouter(<Customers />)
    const totals = await screen.findByRole('list', { name: 'Customer totals' })
    expect(within(totals).getByText('Deletion requests').nextSibling).toHaveTextContent('1')
    expect(screen.getByText('Ana Cruz')).toBeInTheDocument()
    expect(screen.getByText('₱180.00')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Asked to delete account/ }))
    expect(screen.queryByText('Ana Cruz')).not.toBeInTheDocument()
    expect(screen.getByText('Ben Reyes')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /^All/ }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search customers' }), { target: { value: '0917' } })
    expect(screen.getByText('Ana Cruz')).toBeInTheDocument()
    expect(screen.queryByText('Ben Reyes')).not.toBeInTheDocument()
  })

  it('loads a customer’s latest orders when the details open', async () => {
    renderWithRouter(<Customers />)
    fireEvent.click(await screen.findByRole('button', { name: 'Show details for Ana Cruz' }))
    expect(await screen.findByText('WD-9')).toBeInTheDocument()
    expect(api.listCustomerOrders).toHaveBeenCalledWith('a')
  })
})

describe('Admin rider pool', () => {
  it('shows who is free and links to the employee tools', async () => {
    api.listRiders.mockResolvedValue([
      rider({ id: 'r1', name: 'Rita Driver', delivered: 4, total: 5, active: 1, available: false }),
      rider({ id: 'r2', name: 'Sam Rider', kind: 'legacy' }),
    ])
    renderWithRouter(<Riders />)
    const rita = (await screen.findByText('Rita Driver')).closest('tr')!
    expect(within(rita).getByText('1 delivery')).toBeInTheDocument()
    expect(within(rita).getByRole('link', { name: 'Edit Rita Driver' })).toHaveAttribute('href', '/admin/employees/edit?id=r1')

    fireEvent.click(screen.getByRole('radio', { name: /^Available/ }))
    expect(screen.queryByText('Rita Driver')).not.toBeInTheDocument()
    expect(screen.getByText('Sam Rider')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Add a rider' })[0]).toHaveAttribute('href', '/admin/employees/add?department=Delivery')
  })

  it('points to Add a rider when the pool is empty', async () => {
    api.listRiders.mockResolvedValue([])
    renderWithRouter(<Riders />)
    expect(await screen.findByText(/No riders yet/)).toBeInTheDocument()
  })
})

describe('Admin transactions', () => {
  const rows = toTransactions(
    [
      { id: 1, order_reference: 'WD-1', order_date: '2026-12-01T00:00:00Z', user_id: 'a', station_id: 1, status: 'delivered', total_amount: 80, subtotal: 60, delivery_fee: 20, payment_method: 'gcash', payment_status: 'paid', payment_reference: 'REF123' },
      { id: 2, order_reference: 'WD-2', order_date: '2026-12-02T00:00:00Z', user_id: 'b', station_id: 1, status: 'pending', total_amount: 50, subtotal: 50, delivery_fee: 0, payment_method: 'cod', payment_status: 'unpaid', payment_reference: null },
    ],
    new Map([['a', 'Ana Cruz'], ['b', 'Ben Reyes']]),
    new Map([[1, 'Avatar']]),
  )

  beforeEach(() => api.listTransactions.mockResolvedValue(rows))

  it('totals payments, filters by state and reloads for a new range', async () => {
    renderWithRouter(<Transactions />)
    const totals = await screen.findByRole('list', { name: /Payment totals/ })
    expect(within(totals).getByText('Paid').nextSibling).toHaveTextContent('₱80.00')
    expect(within(totals).getByText('Cash due on delivery').nextSibling).toHaveTextContent('₱50.00')
    expect(api.listTransactions).toHaveBeenCalledWith(30)

    fireEvent.click(screen.getByRole('radio', { name: /Cash due on delivery/ }))
    expect(screen.queryByText('WD-1')).not.toBeInTheDocument()
    expect(screen.getByText('WD-2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    await waitFor(() => expect(api.listTransactions).toHaveBeenLastCalledWith(7))
  })

  it('exports what is shown as CSV', async () => {
    renderWithRouter(<Transactions />)
    fireEvent.click(await screen.findByRole('button', { name: 'Download CSV' }))
    expect(downloadCsv).toHaveBeenCalledTimes(1)
    const [header, data, filename] = downloadCsv.mock.calls[0]
    expect(header[0]).toBe('Order')
    expect(data.map((row: string[]) => row[0])).toEqual(['WD-1', 'WD-2'])
    expect(data[0]).toContain('REF123')
    expect(filename).toMatch(/^transactions-\d{4}-\d{2}-\d{2}\.csv$/)
  })
})

describe('Admin reports', () => {
  const now = new Date()
  const today = now.toISOString()

  it('shows totals, a daily chart with a table view, and breakdowns', async () => {
    api.loadReport.mockImplementation(async (days: number) => buildReport(
      [
        { id: 1, order_date: today, status: 'delivered', total_amount: 120, delivery_fee: 20, station_id: 1, payment_method: 'cod' },
        { id: 2, order_date: today, status: 'cancelled', total_amount: 40, delivery_fee: 0, station_id: 1, payment_method: 'gcash' },
      ],
      [{ quantity: 4, price: 25, product_id: 1, products: { name: 'Round refill' } }],
      days,
      new Map([[1, 'Avatar']]),
      now,
    ))
    renderWithRouter(<Reports />)

    const totals = await screen.findByRole('list', { name: 'Totals, last 30 days' })
    expect(within(totals).getByText('Sales').nextSibling).toHaveTextContent('₱120.00')
    expect(within(totals).getByText('Cancelled').nextSibling).toHaveTextContent('1')

    const chart = screen.getByRole('list', { name: 'Sales by day' })
    expect(within(chart).getAllByRole('listitem')).toHaveLength(30)
    fireEvent.click(screen.getByRole('button', { name: 'Orders' }))
    expect(screen.getByRole('list', { name: 'Orders by day' })).toBeInTheDocument()

    expect(screen.getByText('Show as a table')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Top products' })).getByText('Round refill')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Orders by station' })).getByText('Avatar')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }))
    expect(await screen.findByRole('list', { name: 'Totals, last 7 days' })).toBeInTheDocument()
  })

  it('says so when the period has no orders', async () => {
    api.loadReport.mockResolvedValue(buildReport([], [], 30))
    renderWithRouter(<Reports />)
    expect(await screen.findByText('No orders in the last 30 days.')).toBeInTheDocument()
  })
})
