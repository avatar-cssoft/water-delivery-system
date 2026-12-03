import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Home from './Home'

vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../components/useNavRole', () => ({ useNavRole: () => ({ role: 'guest', department: null }) }))

function renderHome() {
  render(<MemoryRouter><Home /></MemoryRouter>)
}

describe('Stations page with one station', () => {
  it('shows the one real station as a single storefront, with no sample listings or station search', () => {
    renderHome()
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
    expect(screen.queryByText('Sample')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Search by station or area')).not.toBeInTheDocument()
    expect(screen.getByText('More stations are coming.')).toBeInTheDocument()
  })

  it('shows the fee, the minimum order and open or closed as text on the station card', () => {
    renderHome()
    const card = screen.getByRole('link', { name: /Avatar Water Station/ })
    expect(card).toHaveTextContent(/Delivery ₱\d+/)
    expect(card).toHaveTextContent('Min. 2 gallons')
    expect(card).toHaveTextContent(/^.*(Open until|Closed, opens)/)
    expect(card).toHaveTextContent('Daily 7:00 AM to 7:00 PM')
  })

  it('says the station delivers to a barangay, matching partial and alternate spelling', () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Does the station deliver to you?'), { target: { value: 'Brgy. camp 7' } })
    expect(screen.getByRole('status')).toHaveTextContent('Avatar Water Station delivers to Brgy. camp 7.')
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
  })

  it('says plainly when the station does not deliver to a barangay, and keeps the station listed', () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Does the station deliver to you?'), { target: { value: 'Itogon' } })
    expect(screen.getByRole('status')).toHaveTextContent('Avatar Water Station doesn’t deliver to Itogon yet.')
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
  })

  it('gives the storefront photo a real description', () => {
    renderHome()
    expect(screen.getByAltText('Avatar Water Station storefront')).toBeInTheDocument()
  })
})
