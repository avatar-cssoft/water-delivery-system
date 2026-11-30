import { unitPriceFor, type Product } from './api/products'
import { formatPrice } from './format'
import { zoneFor, type Station } from './stations'

export type QuoteLine = { product: Product; quantity: number }

export type Quote = {
  /** Gallon containers in the cart (the sum of quantities). */
  units: number
  subtotal: number
  baseFee: number
  zoneFee: number
  floorFee: number
  /** What the customer pays for delivery: the base fee, zone fee and floor fee together. */
  deliveryFee: number
  freeDelivery: boolean
  total: number
  minimumGallons: number
  /** How many more gallons it takes to reach the minimum; 0 when it's met. */
  shortBy: number
  /** One labelled line per part of the delivery fee, in plain words. */
  reasons: { label: string; amount: number }[]
}

/** Total of the cart's lines at their bulk-adjusted unit prices. */
export function cartSubtotal(lines: QuoteLine[]): number {
  return lines.reduce((sum, { product, quantity }) => sum + unitPriceFor(product, quantity) * quantity, 0)
}

/**
 * What the station will charge, worked out the way place_customer_order does it. This
 * is for showing the customer; the database recomputes it and rejects a mismatch.
 */
export function computeQuote(
  station: Station,
  lines: QuoteLine[],
  barangay: string,
  floors: number,
): Quote {
  const units = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cartSubtotal(lines)
  const minimumGallons = station.minimumGallons ?? 1

  const freeDelivery = station.freeDeliveryMinSubtotal != null && subtotal >= station.freeDeliveryMinSubtotal
  const zoneFee = zoneFor(station, barangay)?.feeAdjustment ?? 0
  const baseFee = freeDelivery ? 0 : station.deliveryFee ?? 0
  const appliedZoneFee = freeDelivery ? 0 : zoneFee
  const floorsToPay = Math.max(Math.floor(floors) - (station.freeFloors ?? 0), 0)
  const floorFee = floorsToPay * (station.floorSurcharge ?? 0)
  const deliveryFee = baseFee + appliedZoneFee + floorFee

  const reasons: Quote['reasons'] = []
  if (freeDelivery) {
    reasons.push({ label: 'Free delivery on this order', amount: 0 })
  } else {
    reasons.push({ label: 'Base delivery fee', amount: baseFee })
    if (appliedZoneFee > 0) reasons.push({ label: `Surcharge for ${barangay.trim()}`, amount: appliedZoneFee })
  }
  if (floorFee > 0) {
    reasons.push({
      label: `${floorsToPay} ${floorsToPay === 1 ? 'floor' : 'floors'} up without a lift (${formatPrice(station.floorSurcharge ?? 0)} each)`,
      amount: floorFee,
    })
  }

  return {
    units, subtotal, baseFee, zoneFee: appliedZoneFee, floorFee, deliveryFee, freeDelivery,
    total: subtotal + deliveryFee,
    minimumGallons,
    shortBy: Math.max(minimumGallons - units, 0),
    reasons,
  }
}

/** "Add 1 more gallon to reach the 2-gallon minimum." or null when the minimum is met. */
export function minimumMessage(quote: Pick<Quote, 'shortBy' | 'minimumGallons'>): string | null {
  if (quote.shortBy <= 0) return null
  return `Add ${quote.shortBy} more ${quote.shortBy === 1 ? 'gallon' : 'gallons'} to reach the ${quote.minimumGallons}-gallon minimum.`
}
