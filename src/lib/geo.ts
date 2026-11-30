import { BAGUIO_CENTER, BAGUIO_RADIUS_KM } from './baguioBarangays'
import { zoneFor, type Station } from './stations'
import type { Point } from './deliveryMap'

/** Straight-line distance in kilometres (haversine). */
export function distanceKm(a: Point, b: Point): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRadians(b.latitude - a.latitude)
  const dLng = toRadians(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/** A pin well outside Baguio, or a failed GPS read at (0, 0). */
export function pinOutsideBaguio(point: Point): boolean {
  return distanceKm(point, BAGUIO_CENTER) > BAGUIO_RADIUS_KM
}

/** A pin farther than this from the typed barangay's centre is worth asking about. */
export const PIN_MISMATCH_KM = 3

/**
 * How far the pin is from the middle of the barangay the customer typed, when the station
 * has that barangay's coordinates on record; otherwise null (no warning is possible).
 */
export function pinDistanceFromBarangay(station: Station, barangay: string, point: Point): number | null {
  const zone = zoneFor(station, barangay)
  if (!zone || zone.latitude == null || zone.longitude == null) return null
  return distanceKm(point, { latitude: zone.latitude, longitude: zone.longitude })
}

/** GPS readings worse than this ask the customer to check the pin. */
export const POOR_ACCURACY_METERS = 50
