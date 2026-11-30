import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import Home from './Home'

vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../components/useNavRole', () => ({ useNavRole: () => ({ role: 'guest', department: null }) }))

function renderHome() {
  render(<MemoryRouter><Home /></MemoryRouter>)
}

describe('Stations barangay search', () => {
  it('shows every station, with sample listings labelled as samples, before a barangay is chosen', () => {
    renderHome()
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
    expect(screen.getAllByText('Sample')).toHaveLength(3)
  })

  it('shows the fee, the minimum order and open or closed as text on the station card', () => {
    renderHome()
    const card = screen.getByRole('link', { name: /Avatar Water Station/ })
    expect(card).toHaveTextContent(/Delivery ₱\d+/)
    expect(card).toHaveTextContent('Min. 2 gallons')
    expect(card).toHaveTextContent(/^.*(Open until|Closed, opens)/)
    expect(card).toHaveTextContent('Daily 7:00 AM to 7:00 PM')
  })

  it('matches a barangay by partial and alternate spelling', () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Your barangay'), { target: { value: 'Brgy. camp 7' } })
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
    // Samples have no delivery zone on record, so they don't claim to deliver there.
    expect(screen.queryByText('Sample')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1 station found')
  })

  it('says which barangay has no station instead of showing a blank grid', () => {
    renderHome()
    fireEvent.change(screen.getByLabelText('Your barangay'), { target: { value: 'Itogon' } })
    expect(screen.getByText('No stations deliver to Itogon yet')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all stations' }))
    expect(screen.getByLabelText('Your barangay')).toHaveValue('')
    expect(screen.getByRole('link', { name: /Avatar Water Station/ })).toBeInTheDocument()
  })

  it('gives the storefront photo a real description and the sample a no-photo name', () => {
    renderHome()
    expect(screen.getByAltText('Avatar Water Station storefront')).toBeInTheDocument()
    expect(screen.getByLabelText('Agos Purified Water, sample listing, no photo')).toBeInTheDocument()
  })
})
