import type React from 'react'

// Drawn in the nav icons' stroke (1.8, round caps), for quantity steppers and add actions.
function StrokeIcon({ d, size = 20 }: { d: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d={d} />
    </svg>
  )
}

export const MinusIcon = ({ size }: { size?: number }) => <StrokeIcon d="M5 12h14" size={size} />
export const PlusIcon = ({ size }: { size?: number }) => <StrokeIcon d="M12 5v14M5 12h14" size={size} />

// Larger line icons for the landing page's how-it-works steps (24px grid, 1.8 stroke).
function StepIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

/** A storefront with an awning: picking a station. */
export const StationIcon = () => (
  <StepIcon><path d="M4 10v10h16V10" /><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" /><path d="M10 20v-5h4v5" /></StepIcon>
)

/** A 5-gallon jug: ordering refills. */
export const JugIcon = () => (
  <StepIcon><path d="M10 2.5h4v2.5h-4z" /><path d="M10 5c-3 1-5 2.6-5 5.2V19a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 19v-8.8C19 7.6 17 6 14 5" /><path d="M5 12.5h14M5 16.5h14" /></StepIcon>
)

/** A map pin: the drop-off point. */
export const PinIcon = () => (
  <StepIcon><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></StepIcon>
)

/** A delivery truck: the rider on the way. */
export const TruckIcon = () => (
  <StepIcon><path d="M2.5 6.5h11v10h-11z" /><path d="M13.5 9.5h4l3 3.5v3.5h-7" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="16.5" cy="17.5" r="1.8" /></StepIcon>
)
