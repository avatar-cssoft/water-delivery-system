import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { AdminStation } from '../../lib/api/marketplace'
import Stations from './Stations'

const api = vi.hoisted(() => ({
  listStations: vi.fn(),
  saveStation: vi.fn(),
  setStationActive: vi.fn(),
  addZone: vi.fn(),
  updateZoneFee: vi.fn(),
  removeZone: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({ supabase: {} }))
vi.mock('../../lib/api/marketplace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api/marketplace')>()),
  ...api,
}))

const station = (overrides: Partial<AdminStation> = {}): AdminStation => ({
  id: 1,
  slug: 'avatar',
  name: 'Avatar Water Station',
  isActive: true,
  deliveryFee: 20,
  floorSurcharge: 10,
  freeFloors: 1,
  freeDeliveryMinSubtotal: null,
  minimumGallons: 2,
  opensAt: '07:00',
  closesAt: '19:00',
  openDays: [1, 2, 3, 4, 5, 6, 7],
  contactPhone: null,
  createdAt: null,
  zones: [
    { id: 11, barangay: 'Camp 7', feeAdjustment: 0, latitude: null, longitude: null },
    { id: 12, barangay: 'Irisan', feeAdjustment: 5, latitude: null, longitude: null },
  ],
  payment: { gcash: '09171234567', maya: '', bank: '' },
  ...overrides,
})

function renderPage() {
  render(<MemoryRouter><Stations /></MemoryRouter>)
}

beforeEach(() => {
  Object.values(api).forEach((mock) => mock.mockReset())
  api.listStations.mockResolvedValue([
    station(),
    station({ id: 2, slug: 'agos', name: 'Agos Purified Water', isActive: false, zones: [], payment: { gcash: '', maya: '', bank: '' } }),
  ])
  api.saveStation.mockResolvedValue(3)
  api.setStationActive.mockResolvedValue(undefined)
  api.addZone.mockResolvedValue(undefined)
  api.updateZoneFee.mockResolvedValue(undefined)
  api.removeZone.mockResolvedValue(undefined)
})

describe('Admin water stations', () => {
  it('lists stations with their state and marks the one taking orders', async () => {
    renderPage()
    const avatar = (await screen.findByRole('heading', { name: 'Avatar Water Station' })).closest('li')!
    expect(within(avatar).getByText('Listed')).toBeInTheDocument()
    expect(within(avatar).getByText('Taking orders')).toBeInTheDocument()
    expect(within(avatar).getByText('2 barangays')).toBeInTheDocument()
    expect(within(avatar).getByText('GCash')).toBeInTheDocument()

    const agos = screen.getByRole('heading', { name: 'Agos Purified Water' }).closest('li')!
    expect(within(agos).getByText('Paused')).toBeInTheDocument()
    expect(within(agos).queryByText('Taking orders')).not.toBeInTheDocument()
  })

  it('shows field errors instead of saving a bad form', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Add station' }))
    fireEvent.change(screen.getByLabelText('Station name'), { target: { value: 'A' } })
    fireEvent.change(screen.getByLabelText('Delivery fee (₱)'), { target: { value: 'free' } })
    fireEvent.click(within(screen.getByRole('region', { name: 'Add a station' })).getByRole('button', { name: 'Add station' }))

    expect(await screen.findByText('Enter a station name of 2 to 80 characters.')).toBeInTheDocument()
    expect(screen.getByText(/Enter the delivery fee in pesos/)).toBeInTheDocument()
    expect(screen.getByLabelText('Station name')).toHaveAttribute('aria-invalid', 'true')
    expect(api.saveStation).not.toHaveBeenCalled()
  })

  it('adds a station with the checked values and the slugs already taken', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Add station' }))
    fireEvent.change(screen.getByLabelText('Station name'), { target: { value: 'Bukal Water' } })
    fireEvent.change(screen.getByLabelText('Delivery fee (₱)'), { target: { value: '25' } })
    fireEvent.click(screen.getByLabelText('Sunday'))
    fireEvent.click(within(screen.getByRole('region', { name: 'Add a station' })).getByRole('button', { name: 'Add station' }))

    await waitFor(() => expect(api.saveStation).toHaveBeenCalledTimes(1))
    const [id, values, payment, slugs] = api.saveStation.mock.calls[0]
    expect(id).toBeNull()
    expect(values).toMatchObject({ name: 'Bukal Water', delivery_fee: 25, open_days: [1, 2, 3, 4, 5, 6] })
    expect(payment).toEqual({ gcash_number: null, maya_number: null, bank_details: null })
    expect(slugs).toEqual(['avatar', 'agos'])
    expect(await screen.findByText('Bukal Water was added. It’s paused until you list it.')).toBeInTheDocument()
    expect(api.listStations).toHaveBeenCalledTimes(2)
  })

  it('edits an existing station', async () => {
    renderPage()
    const avatar = (await screen.findByRole('heading', { name: 'Avatar Water Station' })).closest('li')!
    fireEvent.click(within(avatar).getByRole('button', { name: 'Edit details' }))
    expect(screen.getByLabelText('GCash number (optional)')).toHaveValue('09171234567')
    fireEvent.change(screen.getByLabelText('Minimum order (gallons)'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(api.saveStation).toHaveBeenCalled())
    expect(api.saveStation.mock.calls[0][0]).toBe(1)
    expect(api.saveStation.mock.calls[0][1]).toMatchObject({ minimum_gallons: 3 })
  })

  it('warns before pausing the only listed station', async () => {
    renderPage()
    const avatar = (await screen.findByRole('heading', { name: 'Avatar Water Station' })).closest('li')!
    fireEvent.click(within(avatar).getByRole('button', { name: 'Pause' }))
    expect(within(avatar).getByText(/only listed station, so customers won’t be able to order/)).toBeInTheDocument()
    fireEvent.click(within(avatar).getByRole('button', { name: 'Yes, pause' }))

    await waitFor(() => expect(api.setStationActive).toHaveBeenCalledWith(1, false))
    expect(await screen.findByText('Avatar Water Station is paused.')).toBeInTheDocument()
  })

  it('lists a paused station without asking', async () => {
    renderPage()
    const agos = (await screen.findByRole('heading', { name: 'Agos Purified Water' })).closest('li')!
    fireEvent.click(within(agos).getByRole('button', { name: 'List station' }))
    await waitFor(() => expect(api.setStationActive).toHaveBeenCalledWith(2, true))
  })

  it('warns when no station is listed', async () => {
    api.listStations.mockResolvedValue([station({ isActive: false })])
    renderPage()
    expect(await screen.findByText(/No station is listed, so customers can’t place orders/)).toBeInTheDocument()
  })

  it('adds, re-prices and removes delivery barangays', async () => {
    renderPage()
    const avatar = (await screen.findByRole('heading', { name: 'Avatar Water Station' })).closest('li')!
    fireEvent.click(within(avatar).getByRole('button', { name: 'Delivery barangays' }))
    const panel = screen.getByRole('region', { name: 'Delivery barangays: Avatar Water Station' })

    // A duplicate is refused before it reaches the database.
    fireEvent.change(within(panel).getByLabelText('Barangay'), { target: { value: 'brgy. camp 7' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Add barangay' }))
    expect(within(panel).getByText('brgy. camp 7 is already in this station’s zones.')).toBeInTheDocument()

    fireEvent.change(within(panel).getByLabelText('Barangay'), { target: { value: 'Kias' } })
    fireEvent.change(within(panel).getByLabelText('Extra fee (₱)'), { target: { value: '15' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Add barangay' }))
    await waitFor(() => expect(api.addZone).toHaveBeenCalledWith(1, 'Kias', 15))

    fireEvent.change(within(panel).getByLabelText('Extra fee for Irisan'), { target: { value: '7.5' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Save fee for Irisan' }))
    await waitFor(() => expect(api.updateZoneFee).toHaveBeenCalledWith(12, 7.5))

    fireEvent.click(within(panel).getByRole('button', { name: 'Remove Camp 7' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Yes, remove' }))
    await waitFor(() => expect(api.removeZone).toHaveBeenCalledWith(11))
  })

  it('offers a retry when the stations cannot load', async () => {
    api.listStations.mockRejectedValueOnce(new Error('Could not load the stations.'))
    renderPage()
    expect(await screen.findByText('Could not load the stations.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Avatar Water Station' })).toBeInTheDocument()
  })
})
