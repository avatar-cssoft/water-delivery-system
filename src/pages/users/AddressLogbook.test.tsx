import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AddressLogbook from './AddressLogbook'

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), deleteEq: vi.fn(), order: vi.fn() }))

const address = {
  id: 'a1', user_id: 'user-id', recipient_name: 'Jane Doe', phone: '09993053242', label: 'Home',
  address_line: '1 Old Street', barangay: 'Irisan', city: 'Baguio', province: 'Benguet',
  postal_code: '2600', is_default: true, created_at: '2026-01-01',
}

vi.mock('../../lib/supabase', () => {
  const select = {
    select: () => select,
    eq: () => select,
    order: mocks.order,
    delete: () => ({ eq: () => ({ eq: mocks.deleteEq }) }),
  }
  return { supabase: { auth: { getUser: mocks.getUser }, from: () => select } }
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-id' } }, error: null })
  mocks.order.mockResolvedValue({ data: [address], error: null })
  mocks.deleteEq.mockResolvedValue({ error: null })
})

function renderLogbook() {
  render(<MemoryRouter><AddressLogbook /></MemoryRouter>)
}

describe('Address logbook delete', () => {
  it('asks inline before deleting, and Keep address cancels without deleting', async () => {
    renderLogbook()
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Home address' }))
    expect(screen.getByText('Delete this address? This cannot be undone.')).toBeInTheDocument()
    expect(mocks.deleteEq).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Keep address' }))
    expect(screen.queryByText('Delete this address? This cannot be undone.')).not.toBeInTheDocument()
    expect(mocks.deleteEq).not.toHaveBeenCalled()
  })

  it('deletes only after Yes, delete and confirms with a notice', async () => {
    renderLogbook()
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Home address' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(mocks.deleteEq).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('Address deleted.')).toBeInTheDocument()
  })
})
