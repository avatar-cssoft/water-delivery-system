import { describe, expect, it, vi } from 'vitest'
import type { Product } from './api/products'
import { computeQuote, minimumMessage } from './pricing'
import {
  feeText, hoursText, matchingBarangays, minimumText, normalizeBarangay, openStatus, primaryStation,
  stationFromRow, stationServes, type Station,
} from './stations'
import { pinDistanceFromBarangay, pinOutsideBaguio } from './geo'

vi.mock('./supabase', () => ({ supabase: {} }))

const station: Station = {
  ...primaryStation,
  deliveryFee: 20, floorSurcharge: 10, freeFloors: 1, freeDeliveryMinSubtotal: null, minimumGallons: 2,
  zones: [
    { barangay: 'Irisan', feeAdjustment: 0 },
    { barangay: 'Loakan Proper', feeAdjustment: 15, latitude: 16.375, longitude: 120.62 },
    { barangay: 'Aurora Hill Proper', feeAdjustment: 0 },
  ],
}
const round: Product = { id: 1, name: 'Round', description: null, price: 30, stock: 99, containerSize: '5 gal', available: true }

describe('barangay matching', () => {
  it.each(['Irisan', 'irisan', 'Brgy. Irisan', 'BGY IRISAN', ' Barangay  Irisan '])('treats %s as Irisan', (typed) => {
    expect(stationServes(station, typed)).toBe(true)
    expect(normalizeBarangay(typed)).toBe('irisan')
  })

  it('finds partial and alternate spellings', () => {
    expect(matchingBarangays(station, 'aurora')).toEqual(['Aurora Hill Proper'])
    expect(matchingBarangays(station, 'loakan-proper')).toEqual(['Loakan Proper'])
  })

  it('does not serve a barangay outside the zone', () => {
    expect(stationServes(station, 'Itogon')).toBe(false)
  })
})

describe('station hours in Asia/Manila', () => {
  const at = (iso: string) => openStatus(station, new Date(iso))

  it('is open mid-morning Manila time, whatever the device timezone', () => {
    // 02:00 UTC is 10:00 in Manila.
    expect(at('2026-12-02T02:00:00Z')).toEqual({ open: true, label: 'Open until 7:00 PM' })
  })

  it('is closed before opening and says when it opens', () => {
    // 21:00 UTC is 05:00 the next day in Manila.
    expect(at('2026-12-01T21:00:00Z')).toEqual({ open: false, label: 'Closed, opens 7:00 AM' })
  })

  it('is closed after closing and opens tomorrow', () => {
    // 12:00 UTC is 20:00 in Manila.
    expect(at('2026-12-02T12:00:00Z')).toEqual({ open: false, label: 'Closed, opens tomorrow 7:00 AM' })
  })

  it('skips closed days', () => {
    const weekdays = { ...station, hours: { opensAt: '08:00', closesAt: '17:00', openDays: [1, 2, 3, 4, 5] } }
    // Saturday 2026-12-05 10:00 Manila.
    expect(openStatus(weekdays, new Date('2026-12-05T02:00:00Z'))?.label).toBe('Closed, opens Monday 8:00 AM')
  })

  it('describes fee, minimum and hours as text', () => {
    expect(feeText(station)).toBe('Delivery ₱20.00')
    expect(minimumText(station)).toBe('Min. 2 gallons')
    expect(hoursText(station)).toBe('Daily 7:00 AM to 7:00 PM')
  })
})

describe('fee breakdown', () => {
  it('adds the base fee, any zone surcharge and the floors above the free ones', () => {
    const quote = computeQuote(station, [{ product: round, quantity: 3 }], 'Loakan Proper', 4)
    expect(quote.subtotal).toBe(90)
    expect(quote.baseFee).toBe(20)
    expect(quote.zoneFee).toBe(15)
    expect(quote.floorFee).toBe(30)
    expect(quote.deliveryFee).toBe(65)
    expect(quote.total).toBe(155)
    expect(quote.reasons.map(reason => reason.label)).toEqual([
      'Base delivery fee', 'Surcharge for Loakan Proper', '3 floors up without a lift (₱10.00 each)',
    ])
  })

  it('uses bulk prices', () => {
    const bulk = { ...round, tiers: [{ minQuantity: 5, unitPrice: 28 }] }
    expect(computeQuote(station, [{ product: bulk, quantity: 4 }], 'Irisan', 0).subtotal).toBe(120)
    expect(computeQuote(station, [{ product: bulk, quantity: 5 }], 'Irisan', 0).subtotal).toBe(140)
  })

  it('waives the base fee above a free-delivery subtotal but not the stairs', () => {
    const free = { ...station, freeDeliveryMinSubtotal: 100 }
    const quote = computeQuote(free, [{ product: round, quantity: 4 }], 'Irisan', 3)
    expect(quote.freeDelivery).toBe(true)
    expect(quote.deliveryFee).toBe(20)
  })

  it('says how many gallons are missing from the minimum', () => {
    expect(minimumMessage(computeQuote(station, [{ product: round, quantity: 1 }], '', 0)))
      .toBe('Add 1 more gallon to reach the 2-gallon minimum.')
    expect(minimumMessage(computeQuote(station, [{ product: round, quantity: 2 }], '', 0))).toBeNull()
  })
})

describe('station settings from the database', () => {
  it('lays the row over the built-in station', () => {
    const loaded = stationFromRow({
      slug: 'avatar', name: 'Avatar Water Station', delivery_fee: '25.00', floor_surcharge: 5, free_floors: 2,
      free_delivery_min_subtotal: null, minimum_gallons: 3, opens_at: '06:30:00', closes_at: '20:00:00',
      open_days: [1, 2, 3], contact_phone: ' 0744441234 ',
      station_zones: [{ barangay: 'Irisan', fee_adjustment: '0.00' }],
    })
    expect(loaded.deliveryFee).toBe(25)
    expect(loaded.hours).toEqual({ opensAt: '06:30', closesAt: '20:00', openDays: [1, 2, 3] })
    expect(loaded.phone).toBe('0744441234')
    expect(loaded.zones).toEqual([{ barangay: 'Irisan', feeAdjustment: 0 }])
  })
})

describe('pin checks', () => {
  it('flags pins outside Baguio and a failed (0, 0) reading', () => {
    expect(pinOutsideBaguio({ latitude: 16.41, longitude: 120.59 })).toBe(false)
    expect(pinOutsideBaguio({ latitude: 14.6, longitude: 121 })).toBe(true)
    expect(pinOutsideBaguio({ latitude: 0, longitude: 0 })).toBe(true)
  })

  it('measures how far the pin is from the typed barangay, when its centre is known', () => {
    const far = pinDistanceFromBarangay(station, 'Loakan Proper', { latitude: 16.42, longitude: 120.57 })
    expect(far).toBeGreaterThan(3)
    expect(pinDistanceFromBarangay(station, 'Irisan', { latitude: 16.42, longitude: 120.57 })).toBeNull()
  })
})
