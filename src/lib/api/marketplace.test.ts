import { describe, expect, it, vi } from 'vitest'

vi.mock('../supabase', () => ({ supabase: {} }))

import {
  EMPTY_STATION_FORM,
  buildActivity,
  buildReport,
  describeAudit,
  describeQueryError,
  formFromStation,
  paymentBucket,
  phoneMatches,
  stationFromAdminRow,
  storefrontStationId,
  summarizeCustomers,
  summarizeRiders,
  summarizeTransactions,
  toTransactions,
  uniqueSlug,
  validateStationForm,
  validateZone,
  type AdminZone,
} from './marketplace'

const stationRow = {
  id: 1,
  slug: 'avatar',
  name: 'Avatar Water Station',
  is_active: true,
  delivery_fee: '20.00',
  floor_surcharge: '10.00',
  free_floors: 1,
  free_delivery_min_subtotal: null,
  minimum_gallons: 2,
  opens_at: '07:00:00',
  closes_at: '19:00:00',
  open_days: [3, 1, 2],
  contact_phone: ' 074 444 1234 ',
  station_zones: [
    { id: 2, barangay: 'Irisan', fee_adjustment: '5', latitude: null, longitude: null },
    { id: 1, barangay: 'Camp 7', fee_adjustment: 0, latitude: null, longitude: null },
  ],
  station_payment_details: { gcash_number: '09171234567', maya_number: null, bank_details: null },
}

describe('stations', () => {
  it('reads a station row with numbers, sorted days and zones, and its payment details', () => {
    const station = stationFromAdminRow(stationRow)
    expect(station).toMatchObject({
      deliveryFee: 20,
      floorSurcharge: 10,
      opensAt: '07:00',
      closesAt: '19:00',
      openDays: [1, 2, 3],
      contactPhone: '074 444 1234',
      payment: { gcash: '09171234567', maya: '', bank: '' },
    })
    expect(station.zones.map((zone) => zone.barangay)).toEqual(['Camp 7', 'Irisan'])
    expect(station.zones[1].feeAdjustment).toBe(5)
  })

  it('accepts payment details sent as a one-item array', () => {
    const station = stationFromAdminRow({
      ...stationRow,
      station_payment_details: [{ gcash_number: null, maya_number: '0918', bank_details: 'BPI 123' }],
    })
    expect(station.payment).toEqual({ gcash: '', maya: '0918', bank: 'BPI 123' })
  })

  it('takes orders for the listed station with the lowest id', () => {
    expect(storefrontStationId([{ id: 4, isActive: true }, { id: 2, isActive: false }, { id: 3, isActive: true }])).toBe(3)
    expect(storefrontStationId([{ id: 1, isActive: false }])).toBeNull()
  })

  it('makes a slug from the name and avoids ones already used', () => {
    expect(uniqueSlug('Agos Purified Water', [])).toBe('agos-purified-water')
    expect(uniqueSlug('Bukal Water!', ['bukal-water', 'bukal-water-2'])).toBe('bukal-water-3')
    expect(uniqueSlug('Tubig Señora', [])).toBe('tubig-senora')
    expect(uniqueSlug('!!!', [])).toBe('station')
  })

  it('turns a valid form into database values', () => {
    const result = validateStationForm({
      ...EMPTY_STATION_FORM,
      name: '  Linaw   Refill ',
      contactPhone: '(074) 442-1234',
      deliveryFee: '1,000.50',
      freeDeliveryMinSubtotal: '500',
      openDays: [6, 1, 1],
      gcash: '0917 123 4567',
      bank: ' BPI  1234 ',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.station).toMatchObject({
      name: 'Linaw Refill',
      contact_phone: '(074) 442-1234',
      delivery_fee: 1000.5,
      free_delivery_min_subtotal: 500,
      open_days: [1, 6],
    })
    expect(result.payment).toEqual({ gcash_number: '0917 123 4567', maya_number: null, bank_details: 'BPI 1234' })
  })

  it('names every field that is wrong', () => {
    const result = validateStationForm({
      ...EMPTY_STATION_FORM,
      name: 'A',
      deliveryFee: '-5',
      freeFloors: '40',
      freeDeliveryMinSubtotal: '0',
      minimumGallons: '0',
      opensAt: '19:00',
      closesAt: '07:00',
      openDays: [],
      gcash: 'abc',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual(
      ['closesAt', 'deliveryFee', 'freeDeliveryMinSubtotal', 'freeFloors', 'gcash', 'minimumGallons', 'name', 'openDays'].sort(),
    )
  })

  it('round-trips a station through the form', () => {
    const station = stationFromAdminRow(stationRow)
    const result = validateStationForm(formFromStation(station))
    expect(result.ok).toBe(true)
  })

  it('refuses a barangay already in the zones, however it is written', () => {
    const zones: AdminZone[] = [{ id: 1, barangay: 'Aurora Hill Proper', feeAdjustment: 0, latitude: null, longitude: null }]
    const duplicate = validateZone({ barangay: 'Brgy. aurora-hill proper', feeAdjustment: '0' }, zones)
    expect(duplicate.ok).toBe(false)
    expect(validateZone({ barangay: 'Aurora Hill Proper', feeAdjustment: '5' }, zones, 1)).toEqual({
      ok: true, barangay: 'Aurora Hill Proper', feeAdjustment: 5,
    })
    expect(validateZone({ barangay: 'Irisan', feeAdjustment: '' }, zones)).toEqual({ ok: true, barangay: 'Irisan', feeAdjustment: 0 })
    expect(validateZone({ barangay: 'Irisan', feeAdjustment: 'ten' }, zones).ok).toBe(false)
  })

  it('explains missing tables and columns', () => {
    expect(describeQueryError({ code: '42P01' }, 'Could not load.')).toMatch(/table is missing/)
    expect(describeQueryError({ code: 'PGRST204' }, 'Could not load.')).toMatch(/column is missing/)
    expect(describeQueryError({ code: 'XX000' }, 'Could not load.')).toBe('Could not load.')
  })
})

describe('phone search', () => {
  it('finds +63 numbers by their local 09 form and by any digits', () => {
    expect(phoneMatches('+639171234567', '0917 123')).toBe(true)
    expect(phoneMatches('+639171234567', '+63917')).toBe(true)
    expect(phoneMatches('+639171234567', '4567')).toBe(true)
    expect(phoneMatches('+639171234567', '0918')).toBe(false)
    expect(phoneMatches('+639171234567', 'ana')).toBe(false)
    expect(phoneMatches(null, '0917')).toBe(false)
  })
})

describe('customers', () => {
  it('counts orders, leaves cancelled ones out of the spend, and flags deletion requests', () => {
    const [ana, ben] = summarizeCustomers(
      [
        { id: 'a', first_name: 'Ana', last_name: 'Cruz', middle_initial: 'b', phone: '+639171234567', address: null, created_at: '2026-11-01' },
        { id: 'b', first_name: 'Ben', last_name: 'Reyes', middle_initial: null, phone: null, address: '1 Road', created_at: '2026-11-02' },
      ],
      [
        { user_id: 'a', order_date: '2026-12-01T01:00:00Z', status: 'delivered', total_amount: '60.00' },
        { user_id: 'a', order_date: '2026-12-03T01:00:00Z', status: 'cancelled', total_amount: 90 },
        { user_id: 'a', order_date: '2026-12-02T01:00:00Z', status: 'pending', total_amount: 40 },
      ],
      [{ user_id: 'b', status: 'pending' }, { user_id: 'a', status: 'completed' }],
    )
    expect(ana).toMatchObject({
      name: 'Ana B. Cruz', orders: 3, activeOrders: 1, delivered: 1, cancelled: 1, spent: 100,
      lastOrder: '2026-12-03T01:00:00Z', deletionRequested: false,
    })
    expect(ben).toMatchObject({ orders: 0, spent: 0, lastOrder: null, deletionRequested: true })
  })
})

describe('riders', () => {
  it('keeps only riders and counts their deliveries by the order’s status', () => {
    const riders = summarizeRiders(
      [
        { id: 'r1', first_name: 'Rita', last_name: 'Driver', middle_initial: null, phone: null, role: 'employee', department: 'Delivery', created_at: null },
        { id: 'r2', first_name: 'Old', last_name: 'Rider', middle_initial: null, phone: null, role: 'rider', department: null, created_at: null },
        { id: 'm1', first_name: 'Mae', last_name: 'Office', middle_initial: null, phone: null, role: 'employee', department: 'Management', created_at: null },
      ],
      [
        { order_id: 1, employee_id: 'r1', status: 'assigned', created_at: '2026-12-01' },
        { order_id: 2, employee_id: 'r1', status: 'assigned', created_at: '2026-12-05' },
        { order_id: 3, employee_id: 'r1', status: 'assigned', created_at: '2026-12-03' },
        { order_id: 4, employee_id: null, status: 'unassigned', created_at: '2026-12-06' },
      ],
      new Map([[1, 'delivered'], [2, 'out_for_delivery'], [3, 'cancelled']]),
    )
    expect(riders.map((rider) => rider.name)).toEqual(['Old Rider', 'Rita Driver'])
    expect(riders[1]).toMatchObject({ active: 1, delivered: 1, cancelled: 1, total: 3, lastAssigned: '2026-12-05', available: false, kind: 'employee' })
    expect(riders[0]).toMatchObject({ total: 0, available: true, kind: 'legacy' })
  })
})

describe('transactions', () => {
  const rows = toTransactions(
    [
      { id: 1, order_reference: 'WD-1', order_date: '2026-12-01', user_id: 'a', station_id: 1, status: 'delivered', total_amount: 80, subtotal: 60, delivery_fee: 20, payment_method: 'gcash', payment_status: 'paid', payment_reference: 'R1' },
      { id: 2, order_reference: null, order_date: '2026-12-02', user_id: 'b', station_id: null, status: 'pending', total_amount: 50, subtotal: null, delivery_fee: 0, payment_method: 'maya', payment_status: 'verifying', payment_reference: null },
      { id: 3, order_reference: 'WD-3', order_date: '2026-12-02', user_id: 'a', station_id: 9, status: 'out_for_delivery', total_amount: 70, subtotal: 50, delivery_fee: 20, payment_method: 'cod', payment_status: 'unpaid', payment_reference: null },
      { id: 4, order_reference: 'WD-4', order_date: '2026-12-02', user_id: 'a', station_id: 1, status: 'cancelled', total_amount: 30, subtotal: 30, delivery_fee: 0, payment_method: 'cod', payment_status: 'unpaid', payment_reference: null },
      { id: 5, order_reference: 'WD-5', order_date: '2026-12-02', user_id: 'z', station_id: 1, status: 'pending', total_amount: 45, subtotal: 45, delivery_fee: 0, payment_method: 'bank_transfer', payment_status: 'failed', payment_reference: null },
    ],
    new Map([['a', 'Ana Cruz'], ['b', 'Ben Reyes']]),
    new Map([[1, 'Avatar']]),
  )

  it('fills in names and fallbacks', () => {
    expect(rows[1]).toMatchObject({ reference: 'WD-2', station: '—', subtotal: 50 })
    expect(rows[2].station).toBe('Station 9')
    expect(rows[4].customer).toBe('Unknown customer')
  })

  it('puts each payment in one bucket and totals them', () => {
    expect(rows.map(paymentBucket)).toEqual(['collected', 'awaiting', 'cod_due', 'void', 'failed'])
    expect(summarizeTransactions(rows)).toEqual({
      count: 5, collected: 80, awaiting: 50, codDue: 70, failed: 45, deliveryFees: 20,
    })
  })
})

describe('reports', () => {
  const now = new Date('2026-12-08T04:00:00Z') // noon in Manila

  it('fills every day in the range and leaves cancelled orders out of sales', () => {
    const report = buildReport(
      [
        // 23:30 UTC on Dec 7 is Dec 8 in Manila.
        { id: 1, order_date: '2026-12-07T23:30:00Z', status: 'delivered', total_amount: 100, delivery_fee: 20, station_id: 1, payment_method: 'cod' },
        { id: 2, order_date: '2026-12-06T02:00:00Z', status: 'cancelled', total_amount: 50, delivery_fee: 0, station_id: 1, payment_method: 'gcash' },
        { id: 3, order_date: '2026-12-06T03:00:00Z', status: 'pending', total_amount: 60, delivery_fee: 10, station_id: null, payment_method: 'cod' },
      ],
      [
        { quantity: 2, price: 30, product_id: 1, products: { name: 'Round refill' } },
        { quantity: 1, price: '250', product_id: 2, products: [{ name: 'New container' }] },
        { quantity: 1, price: 30, product_id: 1, products: { name: 'Round refill' } },
      ],
      3,
      new Map([[1, 'Avatar']]),
      now,
    )
    expect(report.daily).toEqual([
      { day: '2026-12-06', orders: 2, sales: 60 },
      { day: '2026-12-07', orders: 0, sales: 0 },
      { day: '2026-12-08', orders: 1, sales: 100 },
    ])
    expect(report).toMatchObject({ orders: 3, delivered: 1, cancelled: 1, active: 1, sales: 160, averageOrder: 80, deliveryFees: 30 })
    expect(report.byStation).toEqual([
      { station: 'Avatar', orders: 2, sales: 100 },
      { station: 'No station recorded', orders: 1, sales: 60 },
    ])
    expect(report.byPayment[0]).toEqual({ method: 'cod', count: 2, sales: 160 })
    expect(report.topProducts).toEqual([
      { name: 'Round refill', quantity: 3, sales: 90 },
      { name: 'New container', quantity: 1, sales: 250 },
    ])
  })
})

describe('activity', () => {
  it('describes status, payment and delete changes and skips the rest', () => {
    expect(describeAudit({ id: 1, order_id: 5, action: 'update', new: { status: 'out_for_delivery' }, created_at: '' }))
      .toBe('Order #5 moved to Out for delivery')
    expect(describeAudit({ id: 2, order_id: 5, action: 'update', new: { payment_status: 'paid' }, created_at: '' }))
      .toBe('Order #5 payment marked paid')
    expect(describeAudit({ id: 3, order_id: 5, action: 'delete', new: null, created_at: '' })).toBe('Order #5 was removed')
    expect(describeAudit({ id: 4, order_id: 5, action: 'update', new: { tracking_updated_at: 'x' }, created_at: '' })).toBeNull()
  })

  it('merges placed orders with audit rows, newest first', () => {
    const activity = buildActivity(
      [{ id: 1, order_id: 7, action: 'update', new: { status: 'delivered' }, created_at: '2026-12-08T03:00:00Z' }],
      [{ id: 7, order_date: '2026-12-08T01:00:00Z', order_reference: 'WD-7' }, { id: 8, order_date: null, order_reference: null }],
    )
    expect(activity.map((entry) => entry.text)).toEqual(['Order #7 moved to Delivered', 'Order WD-7 was placed'])
  })
})
