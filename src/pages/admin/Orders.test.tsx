import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdminOrders from './Orders'

const { getUser, from, rpc } = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getUser },
    from,
    rpc,
  },
}))

const defaultDeliveryEmployees = [
  {
    id: 'rider-1',
    first_name: 'Rita',
    last_name: 'Driver',
    middle_initial: 'M',
  },
  {
    id: 'rider-2',
    first_name: 'Sam',
    last_name: 'Rider',
    middle_initial: null,
  },
]
let deliveryEmployees = defaultDeliveryEmployees

const orders = [
  {
    id: 21,
    user_id: 'customer-1',
    order_date: '2026-11-12T08:00:00Z',
    status: 'pending',
    total_amount: 120,
    delivery_address: '1 Delivery Road',
  },
  {
    id: 22,
    user_id: 'customer-2',
    order_date: null,
    status: 'preparing',
    total_amount: 80,
    delivery_address: '2 Water Street',
  },
]

const customerProfiles = [
  { id: 'customer-1', phone: '+63 912 345 6789' },
  { id: 'customer-2', phone: '+63 998 765 4321' },
]

let existingAssignments: {
  id: number
  order_id: number
  employee_id: string | null
  status: string
}[]
let insertedAssignment: Record<string, unknown> | null
let updatedAssignment: Record<string, unknown> | null
let queryFilters: unknown[][]
let deletedFrom: string[]

function renderAtOrders() {
  render(
    <MemoryRouter initialEntries={['/admin/orders']}>
      <Routes>
        <Route path="/admin/orders" element={<AdminOrders />} />
        <Route path="/" element={<h1>Home</h1>} />
        <Route path="/login" element={<h1>Login</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Admin order assignment', () => {
  beforeEach(() => {
    getUser.mockReset()
    getUser.mockResolvedValue({
      data: { user: { id: 'admin-id' } },
      error: null,
    })
    existingAssignments = []
    deliveryEmployees = defaultDeliveryEmployees
    insertedAssignment = null
    updatedAssignment = null
    queryFilters = []

    deletedFrom = []
    rpc.mockReset().mockResolvedValue({ data: null, error: null })

    from.mockReset()
    from.mockImplementation((table: string) => {
      const query = {
        delete: vi.fn(() => ({
          eq: vi.fn(async () => {
            deletedFrom.push(table)
            return { error: null }
          }),
        })),
        select: vi.fn(() => query),
        eq: vi.fn((...args: unknown[]) => {
          queryFilters.push(args)
          return query
        }),
        in: vi.fn(async (...args: unknown[]) => {
          queryFilters.push(args)
          return {
            data: table === 'profiles' ? customerProfiles : [],
            error: null,
          }
        }),
        order: vi.fn(() => {
          if (table === 'orders') {
            return Promise.resolve({ data: orders, error: null })
          }
          if (table === 'deliveries') {
            return Promise.resolve({ data: existingAssignments, error: null })
          }
          return Promise.resolve({ data: deliveryEmployees, error: null })
        }),
        single: vi.fn<() => Promise<{ data: Record<string, unknown>; error: null }>>(
          () => Promise.resolve({ data: { role: 'admin' }, error: null }),
        ),
        maybeSingle: vi.fn(() => {
          const assignment = existingAssignments.find(
            (item) => item.id === queryFilters.at(-1)?.[1],
          )
          return Promise.resolve(
            updatedAssignment
              ? {
                  data: { ...assignment, ...updatedAssignment },
                  error: null,
                }
              : { data: assignment ?? null, error: null },
          )
        }),
        insert: vi.fn((values: Record<string, unknown>) => {
          insertedAssignment = values
          return query
        }),
        update: vi.fn((values: Record<string, unknown>) => {
          updatedAssignment = values
          return query
        }),
      }

      query.select.mockImplementation(() => query)
      query.single.mockImplementation(async () => {
        if (table === 'deliveries' && insertedAssignment) {
          return {
            data: {
              id: 100,
              ...insertedAssignment,
            },
            error: null,
          }
        }
        return { data: { role: 'admin' }, error: null }
      })

      return query
    })
  })

  it('lists orders and Delivery department employees as rider choices', async () => {
    renderAtOrders()

    expect(
      await screen.findByRole('heading', { name: 'Orders' }),
    ).toBeInTheDocument()
    expect(screen.getByText('1 Delivery Road')).toBeInTheDocument()
    expect(screen.getByText('2 Water Street')).toBeInTheDocument()
    expect(screen.getByText('+63 912 345 6789')).toBeInTheDocument()
    expect(screen.getByText('+63 998 765 4321')).toBeInTheDocument()
    expect(screen.getAllByText('Unassigned')).toHaveLength(2)

    expect(queryFilters).toContainEqual(['role', 'employee'])
    expect(queryFilters).toContainEqual(['department', 'Delivery'])
  })

  it('opens a searchable picker with riders listed by their complete available names', async () => {
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))

    expect(await screen.findByRole('option', { name: 'Rita M. Driver' })).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'Sam Rider' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Rita M. Driver' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search riders' })).toBeInTheDocument()
  })

  it('blocks a rider who is already on another active order', async () => {
    // Rita is on order 22, which is still being prepared.
    existingAssignments = [{ id: 7, order_id: 22, employee_id: 'rider-1', status: 'assigned' }]
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest('tr')!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))

    const listbox = await screen.findByRole('listbox', { name: 'Choose rider for order 21' })
    const options = within(listbox).getAllByRole('option')
    // Free riders come first.
    expect(options[0]).toHaveAccessibleName('Sam Rider')
    const rita = within(listbox).getByRole('option', { name: /Rita M\. Driver/ })
    expect(rita).toBeDisabled()
    expect(rita).toHaveTextContent('On order #22')

    fireEvent.click(rita)
    expect(insertedAssignment).toBeNull()
    expect(updatedAssignment).toBeNull()

    // On her own order she can still be picked again.
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))
    const otherRow = screen.getByText('#22').closest('tr')!
    fireEvent.click(within(otherRow).getByRole('button', { name: 'Reassign' }))
    const ownList = await screen.findByRole('listbox', { name: 'Choose rider for order 22' })
    expect(within(ownList).getByRole('option', { name: 'Rita M. Driver' })).toBeEnabled()
  })

  it('frees a rider once their order is delivered', async () => {
    existingAssignments = [{ id: 7, order_id: 22, employee_id: 'rider-1', status: 'assigned' }]
    const original = orders[1].status
    orders[1].status = 'delivered'
    try {
      renderAtOrders()
      const orderRow = (await screen.findByText('#21')).closest('tr')!
      fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))
      expect(await screen.findByRole('option', { name: 'Rita M. Driver' })).toBeEnabled()
    } finally {
      orders[1].status = original
    }
  })

  it('renders only the first five riders, loads five more at the scroll bottom, and filters by name', async () => {
    deliveryEmployees = Array.from({ length: 12 }, (_, index) => ({
      id: `rider-${index + 1}`,
      first_name: `Rider${index + 1}`,
      last_name: 'Employee',
      middle_initial: null,
    }))
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))

    const listbox = await screen.findByRole('listbox', {
      name: 'Choose rider for order 21',
    })
    expect(screen.getByRole('option', { name: 'Rider5 Employee' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Rider6 Employee' })).not.toBeInTheDocument()
    expect(within(listbox).getAllByRole('option')).toHaveLength(5)

    Object.defineProperties(listbox, {
      clientHeight: { configurable: true, value: 126 },
      scrollHeight: { configurable: true, value: 210 },
      scrollTop: { configurable: true, value: 84 },
    })
    fireEvent.scroll(listbox)
    expect(await screen.findByRole('option', { name: 'Rider10 Employee' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Rider11 Employee' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search riders' }), {
      target: { value: 'rider12' },
    })
    expect(screen.getByRole('option', { name: 'Rider12 Employee' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Rider1 Employee' })).not.toBeInTheDocument()
  })

  it('renders the assignment picker as a fixed page overlay and closes it on outside interaction', async () => {
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))

    const picker = await screen.findByLabelText('Search riders')
    expect(picker.parentElement).toHaveStyle({ position: 'fixed' })
    expect(
      Number.parseFloat(picker.parentElement!.style.left),
    ).toBeGreaterThanOrEqual(
      within(orderRow).getByRole('button', { name: 'Assign' }).getBoundingClientRect()
        .right,
    )

    fireEvent.pointerDown(document.body)
    await waitFor(() =>
      expect(
        screen.queryByRole('listbox', { name: 'Choose rider for order 21' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('keeps the picker beside an assignment button near the bottom of the viewport', async () => {
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    const assignButton = within(orderRow).getByRole('button', { name: 'Assign' })
    vi.spyOn(assignButton, 'getBoundingClientRect').mockReturnValue({
      x: 500,
      y: 680,
      top: 680,
      right: 600,
      bottom: 710,
      left: 500,
      width: 100,
      height: 30,
      toJSON: () => ({}),
    })

    fireEvent.click(assignButton)

    const picker = (await screen.findByLabelText('Search riders')).parentElement!
    expect(picker.style.top).toBe('680px')
    expect(picker.style.left).toBe('608px')
    expect(picker).toHaveStyle({ position: 'fixed', overflowY: 'auto' })
  })

  it('assigns an unassigned order to the selected rider', async () => {
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Rita M. Driver' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Order #21 assigned successfully.',
    )
    expect(insertedAssignment).toEqual({
      order_id: 21,
      employee_id: 'rider-1',
      status: 'assigned',
    })
    expect(screen.getByText('Driver, R. M.')).toBeInTheDocument()
  })

  it('reassigns an already assigned order by updating its delivery record', async () => {
    existingAssignments = [
      {
        id: 4,
        order_id: 21,
        employee_id: 'rider-1',
        status: 'assigned',
      },
    ]

    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    expect(within(orderRow).getByText('Driver, R. M.')).toBeInTheDocument()
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Reassign' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Sam Rider' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Order #21 assigned successfully.',
    )
    expect(updatedAssignment).toEqual({
      employee_id: 'rider-2',
      status: 'assigned',
    })
    expect(insertedAssignment).toBeNull()
    await waitFor(() =>
      expect(screen.getByText('Rider, S.')).toBeInTheDocument(),
    )
  })

  it('can assign a rider to an existing unassigned delivery record', async () => {
    existingAssignments = [
      {
        id: 8,
        order_id: 21,
        employee_id: null,
        status: 'assigned',
      },
    ]

    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Assign' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Sam Rider' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Order #21 assigned successfully.',
    )
    expect(updatedAssignment).toEqual({
      employee_id: 'rider-2',
      status: 'assigned',
    })
    expect(insertedAssignment).toBeNull()
  })

  it('lets the admin use the Unassign button to remove the rider from an assigned order', async () => {
    existingAssignments = [
      {
        id: 12,
        order_id: 21,
        employee_id: 'rider-1',
        status: 'assigned',
      },
    ]

    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest(
      'tr',
    )!
    fireEvent.click(
      within(orderRow).getByRole('button', { name: 'Reassign' }),
    )
    const cancelButton = await screen.findByRole('button', { name: 'Cancel' })
    const unassignedButton = screen.getByRole('button', { name: 'Unassign' })
    expect(cancelButton.compareDocumentPosition(unassignedButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(unassignedButton)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Rider removed from order #21.',
    )
    expect(updatedAssignment).toEqual({
      employee_id: null,
      status: 'unassigned',
    })
    expect(within(orderRow).getByText('Unassigned')).toBeInTheDocument()
  })

  it('shows status tabs with counts and filters the list', async () => {
    renderAtOrders()

    await screen.findByText('#21')
    const group = screen.getByRole('group', { name: 'Filter by status' })
    expect(within(group).getByRole('radio', { name: /^All\s*2$/ })).toBeChecked()
    expect(within(group).getByRole('radio', { name: /^Pending\s*1$/ })).toBeInTheDocument()
    expect(within(group).getByRole('radio', { name: /^Preparing\s*1$/ })).toBeInTheDocument()
    expect(within(group).getByRole('radio', { name: /^Delivered\s*0$/ })).toBeInTheDocument()

    fireEvent.click(within(group).getByRole('radio', { name: /^Preparing/ }))
    expect(screen.queryByText('#21')).not.toBeInTheDocument()
    expect(screen.getByText('#22')).toBeInTheDocument()
    expect(screen.getByText('Showing 1 of 1 orders.')).toBeInTheDocument()
  })

  it('keeps Remove out of the row and behind Details with an inline confirm', async () => {
    renderAtOrders()

    const orderRow = (await screen.findByText('#21')).closest('tr')!
    expect(within(orderRow).queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()

    fireEvent.click(within(orderRow).getByRole('button', { name: 'Show details for order #21' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove order' }))
    const confirm = screen.getByRole('group', { name: 'Remove order #21' })
    expect(within(confirm).getByRole('button', { name: 'Yes, remove' })).toBeInTheDocument()
    fireEvent.click(within(confirm).getByRole('button', { name: 'Keep order' }))
    expect(screen.getByRole('button', { name: 'Remove order' })).toBeInTheDocument()
  })

  async function removeOrder21() {
    renderAtOrders()
    const orderRow = (await screen.findByText('#21')).closest('tr')!
    fireEvent.click(within(orderRow).getByRole('button', { name: 'Show details for order #21' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove order' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, remove' }))
  }

  it('removes an order through the admin_delete_order rpc and shows it as Cancelled', async () => {
    await removeOrder21()

    expect(await screen.findByText(/Order #21 removed/)).toBeInTheDocument()
    expect(rpc).toHaveBeenCalledWith('admin_delete_order', { p_order_id: 21 })
    expect(deletedFrom).toEqual([])
    const group = screen.getByRole('group', { name: 'Filter by status' })
    expect(within(group).getByRole('radio', { name: /^Cancelled\s*1$/ })).toBeInTheDocument()
    expect(within(group).getByRole('radio', { name: /^All\s*2$/ })).toBeInTheDocument()
  })

  it('falls back to the two-step delete while the migration is not applied', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function' },
    })
    await removeOrder21()

    expect(await screen.findByText('Order #21 removed.')).toBeInTheDocument()
    expect(deletedFrom).toEqual(['deliveries', 'orders'])
    expect(screen.queryByText('#21')).not.toBeInTheDocument()
  })

  it('shows a friendly message when the rpc refuses a delivered order', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: '22023', message: 'A delivered order cannot be removed.' },
    })
    await removeOrder21()

    expect(await screen.findByText('A delivered order cannot be removed.')).toBeInTheDocument()
    expect(deletedFrom).toEqual([])
    expect(screen.getByText('#21')).toBeInTheDocument()
  })
})
