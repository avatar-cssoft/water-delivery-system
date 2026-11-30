// A starting list of Baguio City barangays the one real station delivers to. It mirrors
// the PLACEHOLDER seed in supabase/migrations/20261201110000_station_domain_and_checkout.sql
// and is only used when the station_zones table cannot be read. The database is the
// source of truth: edit the zones there.
export const FALLBACK_BARANGAYS: string[] = [
  'Aurora Hill Proper', 'Aurora Hill North Central', 'Aurora Hill South Central',
  'Bakakeng Central', 'Bakakeng Norte/Sur', 'Brookside', 'Brookspoint',
  'Cabinet Hill-Teachers Camp', 'Camdas Subdivision', 'Camp 7', 'Camp 8',
  'Country Club Village', 'Dagsian Lower', 'Dagsian Upper', 'Dominican-Mirador',
  'Engineers Hill', 'Fairview Village', 'Gibraltar', 'Happy Hollow',
  'Harrison-Claudio Carantes', 'Holy Ghost Extension', 'Holy Ghost Proper',
  'Imelda Village', 'Irisan', 'Kagitingan', 'Kayang-Hilltop', 'Kias',
  'Legarda-Burnham-Kisad', 'Loakan Liwanag', 'Loakan Proper', 'Lucnab',
  'Magsaysay Private Road', 'Manuel A. Roxas', 'Military Cut-off',
  'Pacdal', 'Padre Burgos', 'Padre Zamora', 'Palma-Urbano', 'Pinsao Pilot Project',
  'Pinsao Proper', 'Quezon Hill Lower', 'Quezon Hill Middle', 'Quezon Hill Upper',
  'Quirino Hill East', 'Quirino Hill Middle', 'Quirino Hill West',
  'Rizal Monument Area', 'Salud Mitra', 'San Luis Village', 'San Roque Village',
  'Sanitary Camp North', 'Sanitary Camp South', 'Santo Tomas Proper',
  'Scout Barrio', 'Session Road Area', 'Teodora Alonzo', 'Trancoville',
  'Victoria Village',
]

/** Roughly the middle of Baguio City, for the "is this pin in Baguio?" check. */
export const BAGUIO_CENTER = { latitude: 16.4023, longitude: 120.596 }
// Baguio City is about 6 km across; beyond this a pin is clearly somewhere else.
export const BAGUIO_RADIUS_KM = 9
