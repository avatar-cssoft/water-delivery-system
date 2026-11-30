import stationPhoto from '../assets/images/station-preview.jpg'

export type Station = {
  name: string
  area?: string
  /** Missing for sample listings, which show a drawn placeholder instead. */
  photo?: string
  /** Where its orders are placed. Sample listings have none and can't be ordered from. */
  storefront?: string
  /** A made-up listing that shows how the browser looks with more stations. */
  sample?: boolean
}

// The one place station data lives, so a stations table can replace it later.
// Each listing points to the storefront that fulfills its orders.
export const primaryStation: Station = {
  name: 'Avatar Water Station',
  area: import.meta.env.VITE_DELIVERY_AREA?.trim(),
  photo: stationPhoto,
  storefront: '/catalog',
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
