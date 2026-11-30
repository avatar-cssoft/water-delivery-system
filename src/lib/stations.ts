import type { SupabaseClient } from '@supabase/supabase-js'
import stationPhoto from '../assets/images/station-preview.jpg'
import { FALLBACK_BARANGAYS } from './baguioBarangays'
import { formatClock, formatPrice } from './format'
import { withTimeout } from './network'
import { supabase } from './supabase'

export type StationHours = {
  /** "07:00" in Asia/Manila. */
  opensAt: string
  closesAt: string
  /** ISO weekdays, 1 = Monday to 7 = Sunday. */
  openDays: number[]
}

export type Station = {
  name: string
  area?: string
  /** Missing for sample listings, which show a drawn placeholder instead. */
  photo?: string
  /** Where its orders are placed. Sample listings have none and can't be ordered from. */
  storefront?: string
  /** A made-up listing that shows how the browser looks with more stations. */
  sample?: boolean
  /** The base fee charged for any delivery in the zone. */
  deliveryFee?: number
  /** Charged per floor above `freeFloors`. */
  floorSurcharge?: number
  freeFloors?: number
  /** A subtotal at or above this waives the base fee. */
  freeDeliveryMinSubtotal?: number | null
  /** The smallest order, counted in gallon containers. */
  minimumGallons?: number
  hours?: StationHours
  /** Barangays it delivers to, with any extra fee for each. */
  zones?: { barangay: string; feeAdjustment: number; latitude?: number; longitude?: number }[]
  /** The station's own line (never a rider's personal number). */
  phone?: string
}

const DEFAULT_HOURS: StationHours = { opensAt: '07:00', closesAt: '19:00', openDays: [1, 2, 3, 4, 5, 6, 7] }

// The one place station data starts. The database (stations and station_zones) replaces
// the numbers below when it can be read; these are the fallbacks and are PLACEHOLDERS,
// not a real price list.
export const primaryStation: Station = {
  name: 'Avatar Water Station',
  area: import.meta.env.VITE_DELIVERY_AREA?.trim(),
  photo: stationPhoto,
  storefront: '/catalog',
  deliveryFee: 20,
  floorSurcharge: 10,
  freeFloors: 1,
  freeDeliveryMinSubtotal: null,
  minimumGallons: 2,
  hours: DEFAULT_HOURS,
  zones: FALLBACK_BARANGAYS.map((barangay) => ({ barangay, feeAdjustment: 0 })),
  phone: import.meta.env.VITE_STATION_PHONE?.trim() || undefined,
}

// Placeholder shops so the browser can be seen with several stations. They are
// labelled as samples everywhere they appear and don't take orders.
export const sampleStations: Station[] = [
  { name: 'Agos Purified Water', area: 'Sample listing', sample: true },
  { name: 'Bukal Water Refilling', area: 'Sample listing', sample: true },
  { name: 'Linaw Refill Station', area: 'Sample listing', sample: true },
]

export const stations: Station[] = [primaryStation, ...sampleStations]

/** Stations that really take orders. */
export const orderableStations = stations.filter((station) => !station.sample)

export const stationArea = (station: Station) => station.area || 'Water refills for delivery'

/** "Brgy. Aurora Hill" and "aurora-hill" compare equal. Mirrors normalize_barangay in SQL. */
export function normalizeBarangay(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/^\s*(barangay|brgy\.?|bgy\.?)\s+/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function zoneFor(station: Station, barangay: string) {
  const key = normalizeBarangay(barangay)
  if (!key) return undefined
  return station.zones?.find((zone) => normalizeBarangay(zone.barangay) === key)
}

/** True when the station delivers there, or when its zones aren't known (the server decides). */
export function stationServes(station: Station, barangay: string): boolean {
  if (!station.zones || station.zones.length === 0) return true
  return Boolean(zoneFor(station, barangay))
}

/** Barangays matching what the customer typed ("camp 7", "Brgy. Irisan", "aurora"). */
export function matchingBarangays(station: Station, query: string): string[] {
  const key = normalizeBarangay(query)
  if (!key) return []
  return (station.zones ?? []).map((zone) => zone.barangay)
    .filter((name) => normalizeBarangay(name).includes(key))
}

const WEEKDAY_NUMBER: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }
const WEEKDAY_NAME = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The current weekday and clock time in Asia/Manila, whatever the device's timezone. */
export function manilaClock(now: Date = new Date()): { isoDay: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    isoDay: WEEKDAY_NUMBER[get('weekday')] ?? 1,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

const toMinutes = (clock: string) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return hours * 60 + (minutes || 0)
}

export type OpenStatus = { open: boolean; label: string }

/** "Open until 7:00 PM" or "Closed, opens 7:00 AM", as text (not only colour). */
export function openStatus(station: Station, now: Date = new Date()): OpenStatus | null {
  const hours = station.hours
  if (!hours) return null
  const { isoDay, minutes } = manilaClock(now)
  const opens = toMinutes(hours.opensAt)
  const closes = toMinutes(hours.closesAt)
  const today = hours.openDays.includes(isoDay)

  if (today && minutes >= opens && minutes < closes) {
    return { open: true, label: `Open until ${formatClock(hours.closesAt)}` }
  }
  if (today && minutes < opens) {
    return { open: false, label: `Closed, opens ${formatClock(hours.opensAt)}` }
  }
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = ((isoDay - 1 + offset) % 7) + 1
    if (hours.openDays.includes(day)) {
      const when = offset === 1 ? 'tomorrow' : WEEKDAY_NAME[day]
      return { open: false, label: `Closed, opens ${when} ${formatClock(hours.opensAt)}` }
    }
  }
  return { open: false, label: 'Closed' }
}

export function hoursText(station: Station): string | null {
  const hours = station.hours
  if (!hours) return null
  const everyDay = hours.openDays.length === 7
  const days = everyDay ? 'Daily' : hours.openDays.map((day) => WEEKDAY_NAME[day].slice(0, 3)).join(', ')
  return `${days} ${formatClock(hours.opensAt)} to ${formatClock(hours.closesAt)}`
}

export function feeText(station: Station): string | null {
  if (station.deliveryFee == null) return null
  return station.deliveryFee === 0 ? 'Free delivery' : `Delivery ${formatPrice(station.deliveryFee)}`
}

export function minimumText(station: Station): string | null {
  const minimum = station.minimumGallons
  if (!minimum) return null
  return `Min. ${minimum} ${minimum === 1 ? 'gallon' : 'gallons'}`
}

type StationRow = {
  slug: string
  name: string
  delivery_fee: number | string
  floor_surcharge: number | string
  free_floors: number
  free_delivery_min_subtotal: number | string | null
  minimum_gallons: number
  opens_at: string
  closes_at: string
  open_days: number[]
  contact_phone: string | null
  station_zones?: {
    barangay: string
    fee_adjustment: number | string
    latitude?: number | null
    longitude?: number | null
  }[] | null
}

const STATION_COLUMNS = 'slug, name, delivery_fee, floor_surcharge, free_floors, free_delivery_min_subtotal, minimum_gallons, opens_at, closes_at, open_days, contact_phone, station_zones(barangay, fee_adjustment, latitude, longitude)'

/** The row's settings laid over the built-in station. A missing field keeps its fallback. */
export function stationFromRow(row: StationRow, base: Station = primaryStation): Station {
  const zones = (row.station_zones ?? [])
    .filter((zone) => typeof zone.barangay === 'string' && zone.barangay.trim())
    .map((zone) => ({
      barangay: zone.barangay.trim(),
      feeAdjustment: Number(zone.fee_adjustment) || 0,
      ...(zone.latitude != null && zone.longitude != null && { latitude: Number(zone.latitude), longitude: Number(zone.longitude) }),
    }))
    .sort((a, b) => a.barangay.localeCompare(b.barangay))
  const freeDelivery = row.free_delivery_min_subtotal == null ? null : Number(row.free_delivery_min_subtotal)
  return {
    ...base,
    name: row.name || base.name,
    deliveryFee: Number(row.delivery_fee) || 0,
    floorSurcharge: Number(row.floor_surcharge) || 0,
    freeFloors: Number(row.free_floors) || 0,
    freeDeliveryMinSubtotal: freeDelivery,
    minimumGallons: Math.max(1, Number(row.minimum_gallons) || 1),
    hours: {
      opensAt: String(row.opens_at).slice(0, 5),
      closesAt: String(row.closes_at).slice(0, 5),
      openDays: Array.isArray(row.open_days) && row.open_days.length > 0 ? row.open_days : DEFAULT_HOURS.openDays,
    },
    zones: zones.length > 0 ? zones : base.zones,
    phone: row.contact_phone?.trim() || base.phone,
  }
}

let cached: { at: number; station: Promise<Station> } | null = null

/**
 * The real station with its settings from the database, falling back to the built-in
 * values when they can't be read (offline, or the tables aren't there yet).
 */
export function fetchPrimaryStation(client?: SupabaseClient): Promise<Station> {
  if (!client && cached && Date.now() - cached.at < 60_000) return cached.station
  const station = (async () => {
    try {
      const db = client ?? supabase
      const { data, error } = await withTimeout(
        db.from('stations').select(STATION_COLUMNS).eq('is_active', true).order('id').limit(1),
      )
      const row = (data as unknown as StationRow[] | null)?.[0]
      return error || !row ? primaryStation : stationFromRow(row)
    } catch {
      return primaryStation
    }
  })()
  if (!client) cached = { at: Date.now(), station }
  return station
}

/** Test hook: forget the remembered station. */
export function resetStationCache(): void {
  cached = null
}

export type PaymentDetails = { gcash?: string; maya?: string; bank?: string }

/** Where to send GCash, Maya or bank payments. Signed-in customers only. */
export async function fetchPaymentDetails(): Promise<PaymentDetails> {
  try {
    const { data } = await withTimeout(
      supabase.from('station_payment_details').select('gcash_number, maya_number, bank_details').limit(1),
    )
    const row = (data as unknown as { gcash_number: string | null; maya_number: string | null; bank_details: string | null }[] | null)?.[0]
    return {
      gcash: row?.gcash_number?.trim() || undefined,
      maya: row?.maya_number?.trim() || undefined,
      bank: row?.bank_details?.trim() || undefined,
    }
  } catch {
    return {}
  }
}
