import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import PrivacyControls from './PrivacyControls'

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }))

vi.mock('../lib/supabase', () => {
  const query = { select: vi.fn(), eq: vi.fn(), update: vi.fn(), single: vi.fn() }
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.update.mockReturnValue(query)
  query.single.mockResolvedValue({ data: null, error: null })
  return { supabase: { from: vi.fn(() => query), rpc: mocks.rpc } }
})

const renderControls = () => render(<MemoryRouter><PrivacyControls userId="u1" /></MemoryRouter>)

describe('PrivacyControls account deletion', () => {
  it('asks inline, focuses the confirm, and returns focus to the trigger on cancel', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    renderControls()
    fireEvent.click(screen.getByRole('button', { name: 'Request account deletion' }))
    expect(screen.getByText(/Your orders and saved addresses will be removed/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Yes, ask to delete' })).toHaveFocus()
    expect(mocks.rpc).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Keep my account' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Request account deletion' })).toHaveFocus())
    expect(confirm).not.toHaveBeenCalled()
  })

  it('sends the request after confirming and announces it', async () => {
    mocks.rpc.mockResolvedValue({ error: null })
    renderControls()
    fireEvent.click(screen.getByRole('button', { name: 'Request account deletion' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, ask to delete' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('We received your request'))
    expect(mocks.rpc).toHaveBeenCalledWith('request_account_deletion')
  })
})
