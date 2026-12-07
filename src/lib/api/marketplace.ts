// Data for the Platform Admin marketplace pages: stations, customers, the rider pool,
// transactions and reports. Every read relies on the admin RLS policies in
// 20261201100000_row_level_security.sql and 20261201110000_station_domain_and_checkout.sql;
// nothing here needs a new migration.
//
// The summaries are pure functions so they can be tested without Supabase.
import { supabase } from '../supabase'
import { withTimeout } from '../network'
import { normalizeBarangay } from '../stations'

// ---------------------------------------------------------------- shared

/** Statuses that still need work. The legacy spellings come from older rows. */
export const ACTIVE_STATUSES = ['pending', 'preparing', 'out_for_delivery', 'confirmed', 'processing', 'in_progress']
export const DELIVERED_STATUSES = ['delivered', 'completed']
export const CANCELLED_STATUSES = ['cancelled', 'canceled', 'failed']

export const isActiveStatus = (status: string | null | undefined) => ACTIVE_STATUSES.includes(String(status).toLowerCase())
export const isDeliveredStatus = (status: string | null | undefined) => DELIVERED_STATUSES.includes(String(status).toLowerCase())
export const isCancelledStatus = (status: string | null | undefined) => CANCELLED_STATUSES.includes(String(status).toLowerCase())

type QueryError = { code?: string; message?: string } | null | undefined

/** Turns a PostgREST error into a sentence an admin can act on. */
export function describeQueryError(error: QueryError, fallback: string): string {
  const code = error?.code
  if (code === '42P01' || code === 'PGRST205') {
    return `${fallback} A table is missing: apply the station and payment migrations (20261201110000 onwards).`
  }
  if (code === '42703' || code === 'PGRST204') {
    return `${fallback} A column is missing: apply the station and payment migrations (20261201110000 onwards).`
  }
  if (code === '42501') return `${fallback} Your account isn’t allowed to do this.`
  return fallback
}

function check<T>(result: { data: T | null; error: QueryError }, fallback: string): T {
  if (result.error) throw new Error(describeQueryError(result.error, fallback))
  return (result.data ?? []) as T
}

export const toNumber = (value: unknown): number => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function personName(row: { first_name?: string | null; last_name?: string | null; middle_initial?: string | null }): string {
  const middle = row.middle_initial?.trim() ? ` ${row.middle_initial.trim().charAt(0).toUpperCase()}.` : ''
  const name = `${row.first_name?.trim() ?? ''}${middle} ${row.last_name?.trim() ?? ''}`.trim()
  return name || 'No name on file'
}

/**
 * True when what the admin typed is part of the phone number, written either way:
 * "0917 123", "+63917" and "917-123" all find +639171234567.
 */
export function phoneMatches(phone: string | null | undefined, typed: string): boolean {
  const query = typed.replace(/\D/g, '')
  if (query.length < 3 || !phone) return false
  const digits = phone.replace(/\D/g, '')
  const local = digits.startsWith('63') ? `0${digits.slice(2)}` : digits
  return digits.includes(query) || local.includes(query)
}

/** "2026-12-08" for an ISO time, in Asia/Manila (the stations' clock). */
export function manilaDay(value: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(value))
}

// ---------------------------------------------------------------- stations

export type AdminZone = {
  id: number
  barangay: string
  feeAdjustment: number
  latitude: number | null
  longitude: number | null
}

export type AdminStation = {
  id: number
  slug: string
  name: string
  isActive: boolean
  deliveryFee: number
  floorSurcharge: number
  freeFloors: number
  freeDeliveryMinSubtotal: number | null
  minimumGallons: number
  opensAt: string
  closesAt: string
  openDays: number[]
  contactPhone: string | null
  createdAt: string | null
  zones: AdminZone[]
  payment: { gcash: string; maya: string; bank: string }
}

type StationRow = {
  id: number
  slug: string
  name: string
  is_active: boolean
  delivery_fee: number | string
  floor_surcharge: number | string
  free_floors: number
  free_delivery_min_subtotal: number | string | null
  minimum_gallons: number
  opens_at: string
  closes_at: string
  open_days: number[] | null
  contact_phone: string | null
  created_at?: string | null
  station_zones?: {
    id: number
    barangay: string
    fee_adjustment: number | string
    latitude: number | null
    longitude: number | null
  }[] | null
  // One-to-one (the table's primary key is station_id), so PostgREST may send an
  // object or a one-item array depending on its version.
  station_payment_details?: PaymentRow | PaymentRow[] | null
}

type PaymentRow = { gcash_number: string | null; maya_number: string | null; bank_details: string | null }

const STATION_SELECT = 'id, slug, name, is_active, delivery_fee, floor_surcharge, free_floors, free_delivery_min_subtotal, minimum_gallons, opens_at, closes_at, open_days, contact_phone, created_at, station_zones(id, barangay, fee_adjustment, latitude, longitude), station_payment_details(gcash_number, maya_number, bank_details)'

export function stationFromAdminRow(row: StationRow): AdminStation {
  const payment = Array.isArray(row.station_payment_details)
    ? row.station_payment_details[0]
    : row.station_payment_details
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    isActive: Boolean(row.is_active),
    deliveryFee: toNumber(row.delivery_fee),
    floorSurcharge: toNumber(row.floor_surcharge),
    freeFloors: toNumber(row.free_floors),
    freeDeliveryMinSubtotal: row.free_delivery_min_subtotal == null ? null : toNumber(row.free_delivery_min_subtotal),
    minimumGallons: Math.max(1, toNumber(row.minimum_gallons)),
    opensAt: String(row.opens_at ?? '07:00').slice(0, 5),
    closesAt: String(row.closes_at ?? '19:00').slice(0, 5),
    openDays: Array.isArray(row.open_days) && row.open_days.length > 0 ? [...row.open_days].sort() : [1, 2, 3, 4, 5, 6, 7],
    contactPhone: row.contact_phone?.trim() || null,
    createdAt: row.created_at ?? null,
    zones: (row.station_zones ?? [])
      .map((zone) => ({
        id: zone.id,
        barangay: zone.barangay,
        feeAdjustment: toNumber(zone.fee_adjustment),
        latitude: zone.latitude ?? null,
        longitude: zone.longitude ?? null,
      }))
      .sort((a, b) => a.barangay.localeCompare(b.barangay)),
    payment: {
      gcash: payment?.gcash_number?.trim() ?? '',
      maya: payment?.maya_number?.trim() ?? '',
      bank: payment?.bank_details?.trim() ?? '',
    },
  }
}

/**
 * The station customers order from: checkout (place_customer_order) and the storefront
 * both use the first active station by id. Null when none is active.
 */
export function storefrontStationId(stations: Pick<AdminStation, 'id' | 'isActive'>[]): number | null {
  const active = stations.filter((station) => station.isActive).map((station) => station.id)
  return active.length > 0 ? Math.min(...active) : null
}

export async function listStations(): Promise<AdminStation[]> {
  const result = await withTimeout(supabase.from('stations').select(STATION_SELECT).order('id'))
  return check<StationRow[]>(result, 'Could not load the stations.').map(stationFromAdminRow)
}

/** What the station form holds: text as typed, so errors can point at a field. */
export type StationForm = {
  name: string
  contactPhone: string
  deliveryFee: string
  floorSurcharge: string
  freeFloors: string
  freeDeliveryMinSubtotal: string
  minimumGallons: string
  opensAt: string
  closesAt: string
  openDays: number[]
  gcash: string
  maya: string
  bank: string
}

export type StationFormErrors = Partial<Record<keyof StationForm, string>>

export const EMPTY_STATION_FORM: StationForm = {
  name: '',
  contactPhone: '',
  deliveryFee: '0',
  floorSurcharge: '0',
  freeFloors: '0',
  freeDeliveryMinSubtotal: '',
  minimumGallons: '1',
  opensAt: '07:00',
  closesAt: '19:00',
  openDays: [1, 2, 3, 4, 5, 6, 7],
  gcash: '',
  maya: '',
  bank: '',
}

export function formFromStation(station: AdminStation): StationForm {
  return {
    name: station.name,
    contactPhone: station.contactPhone ?? '',
    deliveryFee: String(station.deliveryFee),
    floorSurcharge: String(station.floorSurcharge),
    freeFloors: String(station.freeFloors),
    freeDeliveryMinSubtotal: station.freeDeliveryMinSubtotal == null ? '' : String(station.freeDeliveryMinSubtotal),
    minimumGallons: String(station.minimumGallons),
    opensAt: station.opensAt,
    closesAt: station.closesAt,
    openDays: [...station.openDays],
    gcash: station.payment.gcash,
    maya: station.payment.maya,
    bank: station.payment.bank,
  }
}

export type StationValues = {
  name: string
  contact_phone: string | null
  delivery_fee: number
  floor_surcharge: number
  free_floors: number
  free_delivery_min_subtotal: number | null
  minimum_gallons: number
  opens_at: string
  closes_at: string
  open_days: number[]
}

export type PaymentValues = { gcash_number: string | null; maya_number: string | null; bank_details: string | null }

const MONEY = /^\d{1,6}(\.\d{1,2})?$/
const WHOLE = /^\d{1,4}$/
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
const PHONE = /^[+(\d][\d\s()-]{5,19}$/
const ACCOUNT = /^[\d\s+-]{7,20}$/

/** Checks the form the way the database constraints will, so a save rarely fails. */
export function validateStationForm(form: StationForm):
  | { ok: true; station: StationValues; payment: PaymentValues }
  | { ok: false; errors: StationFormErrors } {
  const errors: StationFormErrors = {}
  const name = form.name.replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 80) errors.name = 'Enter a station name of 2 to 80 characters.'

  const phone = form.contactPhone.trim()
  if (phone && (!PHONE.test(phone) || phone.replace(/\D/g, '').length < 7)) errors.contactPhone = 'Enter a phone number with digits, spaces, +, - or brackets.'

  const money = (key: 'deliveryFee' | 'floorSurcharge', label: string) => {
    const value = form[key].replace(/,/g, '').trim()
    if (!MONEY.test(value)) {
      errors[key] = `Enter the ${label} in pesos, for example 20 or 15.50.`
      return 0
    }
    return Number(value)
  }
  const deliveryFee = money('deliveryFee', 'delivery fee')
  const floorSurcharge = money('floorSurcharge', 'floor surcharge')

  const freeFloorsText = form.freeFloors.trim()
  const freeFloors = Number(freeFloorsText)
  if (!WHOLE.test(freeFloorsText) || freeFloors > 30) errors.freeFloors = 'Enter a whole number of floors from 0 to 30.'

  const freeText = form.freeDeliveryMinSubtotal.replace(/,/g, '').trim()
  let freeDelivery: number | null = null
  if (freeText) {
    if (!MONEY.test(freeText) || Number(freeText) <= 0) {
      errors.freeDeliveryMinSubtotal = 'Leave this empty, or enter an amount above zero.'
    } else {
      freeDelivery = Number(freeText)
    }
  }

  const minimumText = form.minimumGallons.trim()
  const minimum = Number(minimumText)
  if (!WHOLE.test(minimumText) || minimum < 1 || minimum > 100) errors.minimumGallons = 'Enter a whole number of gallons from 1 to 100.'

  if (!CLOCK.test(form.opensAt)) errors.opensAt = 'Enter the opening time.'
  if (!CLOCK.test(form.closesAt)) errors.closesAt = 'Enter the closing time.'
  if (!errors.opensAt && !errors.closesAt && form.opensAt >= form.closesAt) {
    errors.closesAt = 'Closing time must be after opening time.'
  }

  const days = [...new Set(form.openDays)].filter((day) => day >= 1 && day <= 7).sort()
  if (days.length === 0) errors.openDays = 'Choose at least one day the station is open.'

  const gcash = form.gcash.trim()
  const maya = form.maya.trim()
  const bank = form.bank.replace(/\s+/g, ' ').trim()
  if (gcash && !ACCOUNT.test(gcash)) errors.gcash = 'Enter the GCash number with digits only.'
  if (maya && !ACCOUNT.test(maya)) errors.maya = 'Enter the Maya number with digits only.'
  if (bank.length > 300) errors.bank = 'Keep the bank details under 300 characters.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    station: {
      name,
      contact_phone: phone || null,
      delivery_fee: deliveryFee,
      floor_surcharge: floorSurcharge,
      free_floors: freeFloors,
      free_delivery_min_subtotal: freeDelivery,
      minimum_gallons: minimum,
      opens_at: form.opensAt,
      closes_at: form.closesAt,
      open_days: days,
    },
    payment: { gcash_number: gcash || null, maya_number: maya || null, bank_details: bank || null },
  }
}

/** "Agos Purified Water" → "agos-purified-water", made unique against `taken`. */
export function uniqueSlug(name: string, taken: string[]): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '') || 'station'
  const used = new Set(taken)
  if (!used.has(base)) return base
  let suffix = 2
  while (used.has(`${base}-${suffix}`)) suffix += 1
  return `${base}-${suffix}`
}

/** Creates a station (inactive, so it doesn't take orders before it's set up) or saves one. */
export async function saveStation(
  id: number | null,
  station: StationValues,
  payment: PaymentValues,
  takenSlugs: string[],
): Promise<number> {
  let stationId = id
  if (stationId === null) {
    const inserted = await withTimeout(
      supabase.from('stations')
        .insert({ ...station, slug: uniqueSlug(station.name, takenSlugs), is_active: false })
        .select('id')
        .single(),
    )
    stationId = check<{ id: number }>(inserted, 'Could not add the station.').id
  } else {
    const updated = await withTimeout(supabase.from('stations').update(station).eq('id', stationId))
    check(updated, 'Could not save the station.')
  }

  const paid = await withTimeout(
    supabase.from('station_payment_details').upsert({ station_id: stationId, ...payment }, { onConflict: 'station_id' }),
  )
  check(paid, 'The station was saved, but its payment details were not.')
  return stationId
}

export async function setStationActive(id: number, active: boolean): Promise<void> {
  const result = await withTimeout(supabase.from('stations').update({ is_active: active }).eq('id', id))
  check(result, active ? 'Could not list the station.' : 'Could not pause the station.')
}

export type ZoneForm = { barangay: string; feeAdjustment: string }

export function validateZone(form: ZoneForm, existing: AdminZone[], editingId: number | null = null):
  | { ok: true; barangay: string; feeAdjustment: number }
  | { ok: false; errors: Partial<Record<keyof ZoneForm, string>> } {
  const errors: Partial<Record<keyof ZoneForm, string>> = {}
  const barangay = form.barangay.replace(/\s+/g, ' ').trim()
  if (barangay.length < 2 || barangay.length > 80) {
    errors.barangay = 'Enter a barangay name of 2 to 80 characters.'
  } else if (existing.some((zone) => zone.id !== editingId && normalizeBarangay(zone.barangay) === normalizeBarangay(barangay))) {
    errors.barangay = `${barangay} is already in this station’s zones.`
  }
  const feeText = form.feeAdjustment.replace(/,/g, '').trim() || '0'
  if (!MONEY.test(feeText)) errors.feeAdjustment = 'Enter the extra fee in pesos, or 0.'
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, barangay, feeAdjustment: Number(feeText) }
}

export async function addZone(stationId: number, barangay: string, feeAdjustment: number): Promise<void> {
  const result = await withTimeout(
    supabase.from('station_zones').insert({ station_id: stationId, barangay, fee_adjustment: feeAdjustment }),
  )
  if (result.error?.code === '23505') throw new Error(`${barangay} is already in this station’s zones.`)
  check(result, 'Could not add the barangay.')
}

export async function updateZoneFee(zoneId: number, feeAdjustment: number): Promise<void> {
  const result = await withTimeout(supabase.from('station_zones').update({ fee_adjustment: feeAdjustment }).eq('id', zoneId))
  check(result, 'Could not change the barangay fee.')
}

export async function removeZone(zoneId: number): Promise<void> {
  const result = await withTimeout(supabase.from('station_zones').delete().eq('id', zoneId))
  check(result, 'Could not remove the barangay.')
}

// ---------------------------------------------------------------- orders (shared by several pages)

export type OrderFact = {
  id: number
  user_id: string
  order_date: string | null
  status: string
  total_amount: number | string
  station_id?: number | null
}

// ---------------------------------------------------------------- customers

type CustomerProfileRow = {
  id: string
  first_name: string | null
  last_name: string | null
  middle_initial: string | null
  phone: string | null
  address: string | null
  created_at: string | null
}

export type CustomerSummary = {
  id: string
  name: string
  phone: string | null
  address: string | null
  joined: string | null
  orders: number
  activeOrders: number
  delivered: number
  cancelled: number
  /** Total of the orders that weren't cancelled. */
  spent: number
  lastOrder: string | null
  deletionRequested: boolean
}

export function summarizeCustomers(
  profiles: CustomerProfileRow[],
  orders: Pick<OrderFact, 'user_id' | 'order_date' | 'status' | 'total_amount'>[],
  deletionRequests: { user_id: string; status: string }[] = [],
): CustomerSummary[] {
  const pendingDeletion = new Set(deletionRequests.filter((request) => request.status === 'pending').map((request) => request.user_id))
  const byCustomer = new Map<string, typeof orders>()
  for (const order of orders) {
    const list = byCustomer.get(order.user_id) ?? []
    list.push(order)
    byCustomer.set(order.user_id, list)
  }

  return profiles.map((profile) => {
    const placed = byCustomer.get(profile.id) ?? []
    let spent = 0
    let lastOrder: string | null = null
    for (const order of placed) {
      if (!isCancelledStatus(order.status)) spent += toNumber(order.total_amount)
      if (order.order_date && (!lastOrder || order.order_date > lastOrder)) lastOrder = order.order_date
    }
    return {
      id: profile.id,
      name: personName(profile),
      phone: profile.phone?.trim() || null,
      address: profile.address?.trim() || null,
      joined: profile.created_at,
      orders: placed.length,
      activeOrders: placed.filter((order) => isActiveStatus(order.status)).length,
      delivered: placed.filter((order) => isDeliveredStatus(order.status)).length,
      cancelled: placed.filter((order) => isCancelledStatus(order.status)).length,
      spent: Math.round(spent * 100) / 100,
      lastOrder,
      deletionRequested: pendingDeletion.has(profile.id),
    }
  })
}

export async function listCustomers(): Promise<CustomerSummary[]> {
  const [profiles, orders, deletions] = await Promise.all([
    withTimeout(
      supabase.from('profiles')
        .select('id, first_name, last_name, middle_initial, phone, address, created_at')
        .in('role', ['user', 'customer'])
        .order('created_at', { ascending: false }),
    ),
    withTimeout(supabase.from('orders').select('user_id, order_date, status, total_amount')),
    // Only exists once the privacy migration is applied; the list works without it.
    withTimeout(supabase.from('account_deletion_requests').select('user_id, status')).catch(() => ({ data: [], error: null })),
  ])
  return summarizeCustomers(
    check<CustomerProfileRow[]>(profiles, 'Could not load the customers.'),
    check<Pick<OrderFact, 'user_id' | 'order_date' | 'status' | 'total_amount'>[]>(orders, 'Could not load the customers’ orders.'),
    deletions.error ? [] : ((deletions.data ?? []) as { user_id: string; status: string }[]),
  )
}

/** One customer's latest orders, for the detail row. */
export async function listCustomerOrders(customerId: string, limit = 10) {
  const result = await withTimeout(
    supabase.from('orders')
      .select('id, order_reference, order_date, status, total_amount, delivery_address')
      .eq('user_id', customerId)
      .order('order_date', { ascending: false })
      .limit(limit),
  )
  return check<{
    id: number
    order_reference: string | null
    order_date: string | null
    status: string
    total_amount: number | string
    delivery_address: string
  }[]>(result, 'Could not load this customer’s orders.')
}

// ---------------------------------------------------------------- rider pool

type RiderProfileRow = {
  id: string
  first_name: string | null
  last_name: string | null
  middle_initial: string | null
  phone: string | null
  role: string
  department: string | null
  created_at: string | null
}

type DeliveryRow = { order_id: number; employee_id: string | null; status: string | null; created_at: string | null }

export type RiderSummary = {
  id: string
  name: string
  phone: string | null
  /** 'Delivery' employees, or the legacy 'rider' role. */
  kind: 'employee' | 'legacy'
  joined: string | null
  /** Orders on the way or being prepared for this rider. */
  active: number
  delivered: number
  cancelled: number
  total: number
  lastAssigned: string | null
  available: boolean
}

export const isRiderProfile = (row: Pick<RiderProfileRow, 'role' | 'department'>) =>
  row.role === 'rider' || (row.role === 'employee' && row.department === 'Delivery')

export function summarizeRiders(
  profiles: RiderProfileRow[],
  deliveries: DeliveryRow[],
  orderStatus: Map<number, string>,
): RiderSummary[] {
  return profiles.filter(isRiderProfile).map((profile) => {
    const mine = deliveries.filter((delivery) => delivery.employee_id === profile.id)
    let active = 0
    let delivered = 0
    let cancelled = 0
    let lastAssigned: string | null = null
    for (const delivery of mine) {
      const status = orderStatus.get(delivery.order_id) ?? delivery.status ?? ''
      if (isActiveStatus(status) || status === 'assigned') active += 1
      else if (isDeliveredStatus(status)) delivered += 1
      else if (isCancelledStatus(status)) cancelled += 1
      if (delivery.created_at && (!lastAssigned || delivery.created_at > lastAssigned)) lastAssigned = delivery.created_at
    }
    return {
      id: profile.id,
      name: personName(profile),
      phone: profile.phone?.trim() || null,
      kind: profile.role === 'rider' ? 'legacy' as const : 'employee' as const,
      joined: profile.created_at,
      active,
      delivered,
      cancelled,
      total: mine.length,
      lastAssigned,
      available: active === 0,
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

export async function listRiders(): Promise<RiderSummary[]> {
  const [profiles, deliveries, orders] = await Promise.all([
    withTimeout(
      supabase.from('profiles')
        .select('id, first_name, last_name, middle_initial, phone, role, department, created_at')
        .in('role', ['employee', 'rider']),
    ),
    withTimeout(supabase.from('deliveries').select('order_id, employee_id, status, created_at')),
    withTimeout(supabase.from('orders').select('id, status')),
  ])
  const statusById = new Map(
    check<{ id: number; status: string }[]>(orders, 'Could not load the riders’ orders.').map((order) => [order.id, order.status]),
  )
  return summarizeRiders(
    check<RiderProfileRow[]>(profiles, 'Could not load the riders.'),
    check<DeliveryRow[]>(deliveries, 'Could not load the deliveries.'),
    statusById,
  )
}

// ---------------------------------------------------------------- transactions

export type TransactionRow = {
  id: number
  order_reference: string | null
  order_date: string | null
  user_id: string
  station_id: number | null
  status: string
  total_amount: number | string
  subtotal: number | string | null
  delivery_fee: number | string | null
  payment_method: string | null
  payment_status: string | null
  payment_reference: string | null
}

export type Transaction = {
  id: number
  reference: string
  date: string | null
  customer: string
  station: string
  orderStatus: string
  method: string
  paymentStatus: string
  paymentReference: string | null
  subtotal: number
  deliveryFee: number
  total: number
}

export type TransactionTotals = {
  count: number
  /** Paid, and the order wasn't cancelled. */
  collected: number
  /** Digital payments still being sent or checked. */
  awaiting: number
  /** Cash on delivery for orders still on their way. */
  codDue: number
  /** Payments marked as not received. */
  failed: number
  deliveryFees: number
}

/** Which bucket a payment sits in. Cancelled orders never count as money owed. */
export function paymentBucket(t: Pick<Transaction, 'method' | 'paymentStatus' | 'orderStatus'>):
  'collected' | 'awaiting' | 'cod_due' | 'failed' | 'void' {
  if (t.paymentStatus === 'paid') return 'collected'
  if (t.paymentStatus === 'failed') return 'failed'
  if (isCancelledStatus(t.orderStatus)) return 'void'
  if (t.method === 'cod') return 'cod_due'
  return 'awaiting'
}

export function toTransactions(
  rows: TransactionRow[],
  customers: Map<string, string>,
  stations: Map<number, string>,
): Transaction[] {
  return rows.map((row) => ({
    id: row.id,
    reference: row.order_reference?.trim() || `WD-${row.id}`,
    date: row.order_date,
    customer: customers.get(row.user_id) ?? 'Unknown customer',
    station: row.station_id == null ? '—' : stations.get(row.station_id) ?? `Station ${row.station_id}`,
    orderStatus: row.status,
    method: row.payment_method ?? 'cod',
    paymentStatus: row.payment_status ?? 'unpaid',
    paymentReference: row.payment_reference?.trim() || null,
    subtotal: toNumber(row.subtotal ?? row.total_amount),
    deliveryFee: toNumber(row.delivery_fee),
    total: toNumber(row.total_amount),
  }))
}

export function summarizeTransactions(transactions: Transaction[]): TransactionTotals {
  const totals: TransactionTotals = { count: transactions.length, collected: 0, awaiting: 0, codDue: 0, failed: 0, deliveryFees: 0 }
  for (const t of transactions) {
    const bucket = paymentBucket(t)
    if (bucket === 'collected') {
      totals.collected += t.total
      totals.deliveryFees += t.deliveryFee
    } else if (bucket === 'awaiting') totals.awaiting += t.total
    else if (bucket === 'cod_due') totals.codDue += t.total
    else if (bucket === 'failed') totals.failed += t.total
  }
  for (const key of ['collected', 'awaiting', 'codDue', 'failed', 'deliveryFees'] as const) {
    totals[key] = Math.round(totals[key] * 100) / 100
  }
  return totals
}

/** ISO time `days` days ago, or null for all time. */
export function sinceDays(days: number | null, now: Date = new Date()): string | null {
  if (days === null) return null
  return new Date(now.getTime() - days * 86_400_000).toISOString()
}

async function namesFor(userIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds)]
  if (ids.length === 0) return new Map()
  const result = await withTimeout(
    supabase.from('profiles').select('id, first_name, last_name, middle_initial').in('id', ids),
  )
  const rows = check<{ id: string; first_name: string | null; last_name: string | null; middle_initial: string | null }[]>(
    result, 'Could not load customer names.',
  )
  return new Map(rows.map((row) => [row.id, personName(row)]))
}

async function stationNames(): Promise<Map<number, string>> {
  const result = await withTimeout(supabase.from('stations').select('id, name'))
  if (result.error) return new Map()
  return new Map(((result.data ?? []) as { id: number; name: string }[]).map((row) => [row.id, row.name]))
}

export async function listTransactions(days: number | null): Promise<Transaction[]> {
  let query = supabase.from('orders')
    .select('id, order_reference, order_date, user_id, station_id, status, total_amount, subtotal, delivery_fee, payment_method, payment_status, payment_reference')
  const since = sinceDays(days)
  if (since) query = query.gte('order_date', since)
  const result = await withTimeout(query.order('order_date', { ascending: false }))
  const rows = check<TransactionRow[]>(result, 'Could not load the transactions.')
  const [customers, stations] = await Promise.all([namesFor(rows.map((row) => row.user_id)), stationNames()])
  return toTransactions(rows, customers, stations)
}

// ---------------------------------------------------------------- reports

export type ReportOrder = {
  id: number
  order_date: string | null
  status: string
  total_amount: number | string
  delivery_fee: number | string | null
  station_id: number | null
  payment_method: string | null
}

export type ReportItem = {
  quantity: number
  price: number | string
  product_id: number
  products?: { name: string | null } | { name: string | null }[] | null
}

export type Report = {
  days: number
  orders: number
  delivered: number
  cancelled: number
  active: number
  /** Total of orders that weren't cancelled. */
  sales: number
  averageOrder: number
  deliveryFees: number
  daily: { day: string; orders: number; sales: number }[]
  byStatus: { status: string; count: number }[]
  byPayment: { method: string; count: number; sales: number }[]
  byStation: { station: string; orders: number; sales: number }[]
  topProducts: { name: string; quantity: number; sales: number }[]
}

const round = (value: number) => Math.round(value * 100) / 100

export function buildReport(
  orders: ReportOrder[],
  items: ReportItem[],
  days: number,
  stationNamesById: Map<number, string> = new Map(),
  now: Date = new Date(),
): Report {
  const counted = orders.filter((order) => !isCancelledStatus(order.status))
  const sales = counted.reduce((sum, order) => sum + toNumber(order.total_amount), 0)

  // One entry per Manila day in the range, oldest first, so empty days show as zero.
  const daily = new Map<string, { day: string; orders: number; sales: number }>()
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = manilaDay(new Date(now.getTime() - offset * 86_400_000))
    daily.set(day, { day, orders: 0, sales: 0 })
  }
  for (const order of orders) {
    if (!order.order_date) continue
    const entry = daily.get(manilaDay(order.order_date))
    if (!entry) continue
    entry.orders += 1
    if (!isCancelledStatus(order.status)) entry.sales += toNumber(order.total_amount)
  }

  const tally = <K extends string>(keyOf: (order: ReportOrder) => K) => {
    const map = new Map<K, { count: number; sales: number }>()
    for (const order of orders) {
      const key = keyOf(order)
      const entry = map.get(key) ?? { count: 0, sales: 0 }
      entry.count += 1
      if (!isCancelledStatus(order.status)) entry.sales += toNumber(order.total_amount)
      map.set(key, entry)
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count)
  }

  const products = new Map<string, { name: string; quantity: number; sales: number }>()
  for (const item of items) {
    const joined = Array.isArray(item.products) ? item.products[0] : item.products
    const name = joined?.name?.trim() || `Product ${item.product_id}`
    const entry = products.get(name) ?? { name, quantity: 0, sales: 0 }
    entry.quantity += toNumber(item.quantity)
    entry.sales += toNumber(item.quantity) * toNumber(item.price)
    products.set(name, entry)
  }

  return {
    days,
    orders: orders.length,
    delivered: orders.filter((order) => isDeliveredStatus(order.status)).length,
    cancelled: orders.length - counted.length,
    active: orders.filter((order) => isActiveStatus(order.status)).length,
    sales: round(sales),
    averageOrder: counted.length ? round(sales / counted.length) : 0,
    deliveryFees: round(counted.reduce((sum, order) => sum + toNumber(order.delivery_fee), 0)),
    daily: [...daily.values()].map((entry) => ({ ...entry, sales: round(entry.sales) })),
    byStatus: tally((order) => String(order.status).toLowerCase()).map(([status, entry]) => ({ status, count: entry.count })),
    byPayment: tally((order) => order.payment_method ?? 'cod').map(([method, entry]) => ({ method, count: entry.count, sales: round(entry.sales) })),
    byStation: tally((order) => (order.station_id == null ? 'none' : String(order.station_id))).map(([key, entry]) => ({
      station: key === 'none' ? 'No station recorded' : stationNamesById.get(Number(key)) ?? `Station ${key}`,
      orders: entry.count,
      sales: round(entry.sales),
    })),
    topProducts: [...products.values()]
      .map((entry) => ({ ...entry, sales: round(entry.sales) }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5),
  }
}

export async function loadReport(days: number): Promise<Report> {
  const since = sinceDays(days) as string
  const [orders, items, stations] = await Promise.all([
    withTimeout(
      supabase.from('orders')
        .select('id, order_date, status, total_amount, delivery_fee, station_id, payment_method')
        .gte('order_date', since),
    ),
    // Lines of orders in the range; cancelled orders' lines are left out of product totals.
    withTimeout(
      supabase.from('order_items')
        .select('quantity, price, product_id, products(name), orders!inner(order_date, status)')
        .gte('orders.order_date', since)
        .not('orders.status', 'in', '(cancelled,canceled,failed)'),
    ),
    stationNames(),
  ])
  return buildReport(
    check<ReportOrder[]>(orders, 'Could not load the orders for this report.'),
    check<ReportItem[]>(items, 'Could not load the products for this report.'),
    days,
    stations,
  )
}

// ---------------------------------------------------------------- overview

export type OverviewStats = {
  stations: { total: number; active: number } | null
  customers: number | null
  activeOrders: number | null
  riders: { total: number; available: number } | null
}

export type ActivityEntry = { id: string; at: string; text: string; orderId: number }

type AuditRow = { id: number; order_id: number; action: string; new: Record<string, unknown> | null; created_at: string }

const STATUS_WORDS: Record<string, string> = {
  pending: 'Pending',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
  failed: 'Failed',
}

const PAYMENT_WORDS: Record<string, string> = {
  paid: 'paid',
  failed: 'not received',
  verifying: 'being checked',
  awaiting_payment: 'awaiting payment',
  unpaid: 'pay on delivery',
}

/** Plain words for one audit row, or null when nothing worth showing changed. */
export function describeAudit(row: AuditRow): string | null {
  if (row.action === 'delete') return `Order #${row.order_id} was removed`
  const changed = row.new ?? {}
  if (typeof changed.status === 'string') {
    return `Order #${row.order_id} moved to ${STATUS_WORDS[changed.status] ?? changed.status.replaceAll('_', ' ')}`
  }
  if (typeof changed.payment_status === 'string') {
    return `Order #${row.order_id} payment marked ${PAYMENT_WORDS[changed.payment_status] ?? changed.payment_status}`
  }
  return null
}

export function buildActivity(
  audit: AuditRow[],
  placed: { id: number; order_date: string | null; order_reference: string | null }[],
  limit = 8,
): ActivityEntry[] {
  const entries: ActivityEntry[] = []
  for (const row of audit) {
    const text = describeAudit(row)
    if (text) entries.push({ id: `audit-${row.id}`, at: row.created_at, text, orderId: row.order_id })
  }
  for (const order of placed) {
    if (!order.order_date) continue
    entries.push({
      id: `placed-${order.id}`,
      at: order.order_date,
      text: `Order ${order.order_reference?.trim() || `#${order.id}`} was placed`,
      orderId: order.id,
    })
  }
  return entries.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit)
}

/** Each figure loads on its own, so one missing table doesn't blank the dashboard. */
export async function loadOverview(): Promise<{ stats: OverviewStats; activity: ActivityEntry[] | null }> {
  const [stations, customers, activeOrders, riders, audit, placed] = await Promise.allSettled([
    listStations(),
    withTimeout(supabase.from('profiles').select('id', { count: 'exact', head: true }).in('role', ['user', 'customer'])),
    withTimeout(supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ACTIVE_STATUSES)),
    listRiders(),
    withTimeout(supabase.from('order_audit').select('id, order_id, action, new, created_at').order('created_at', { ascending: false }).limit(12)),
    withTimeout(supabase.from('orders').select('id, order_date, order_reference').order('order_date', { ascending: false }).limit(8)),
  ])

  const count = (result: PromiseSettledResult<{ count: number | null; error: QueryError }>) =>
    result.status === 'fulfilled' && !result.value.error ? result.value.count ?? 0 : null

  const auditRows = audit.status === 'fulfilled' && !audit.value.error ? (audit.value.data ?? []) as AuditRow[] : []
  const placedRows = placed.status === 'fulfilled' && !placed.value.error
    ? (placed.value.data ?? []) as { id: number; order_date: string | null; order_reference: string | null }[]
    : null

  return {
    stats: {
      stations: stations.status === 'fulfilled'
        ? { total: stations.value.length, active: stations.value.filter((station) => station.isActive).length }
        : null,
      customers: count(customers),
      activeOrders: count(activeOrders),
      riders: riders.status === 'fulfilled'
        ? { total: riders.value.length, available: riders.value.filter((rider) => rider.available).length }
        : null,
    },
    activity: placedRows === null && auditRows.length === 0 ? null : buildActivity(auditRows, placedRows ?? []),
  }
}
