export type StampState = 'delivered' | 'active' | 'cancelled' | 'slot'

// One fixed, slightly uneven ink edge, so every stamp reads as the same stamp.
const EDGE = 'M16 1.6 18.3 1.7 20.3 2.7 22.4 3.4 24.4 4.4 26.2 5.8 27.3 7.8 29.2 9.3 29.8 11.5 30.1 13.8 30.2 16 30.5 18.3 29.9 20.5 28.4 22.3 27.6 24.5 26 26 24.6 27.8 22.4 28.5 20.5 29.8 18.3 30.2 16 30 13.8 29.7 11.4 30.2 9.2 29.3 7.8 27.3 5.9 26.1 3.9 24.8 3.5 22.4 2.4 20.4 1.7 18.3 1.4 16 2 13.8 2.6 11.7 2.7 9.2 4.4 7.6 6 6 7.5 4.3 9.5 3.3 11.7 2.7 13.7 1.5Z'
const DROP = 'M16 9c2.7 3.4 4.8 6.2 4.8 8.9a4.8 4.8 0 0 1-9.6 0C11.2 15.2 13.3 12.4 16 9Z'

/**
 * The order-history stamp. Filled: delivered. Outline: in progress (the seal dot
 * marks "out for delivery"). Dashed grey: cancelled or failed. Ruled circle: the
 * free slot for the next order.
 */
export default function Stamp({ state, size = 28, label, seal = false, land = false }: {
  state: StampState
  size?: number
  label?: string
  seal?: boolean
  land?: boolean
}) {
  return (
    <svg
      className={land ? 'stamp stamp--land' : 'stamp'}
      data-state={state}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {state === 'delivered' && <>
        <circle className="stamp-ink" cx="16" cy="16" r="15" fill="none" stroke="var(--stamp)" strokeWidth="2" />
        <path d={EDGE} fill="var(--stamp)" />
        <circle cx="16" cy="16" r="10.6" fill="none" stroke="var(--card)" strokeWidth="1" />
        <path d={DROP} fill="var(--card)" />
      </>}
      {state === 'active' && <>
        <circle className="stamp-ink" cx="16" cy="16" r="15" fill="none" stroke="var(--stamp)" strokeWidth="2" />
        <path d={EDGE} fill="var(--stamp-soft)" stroke="var(--stamp)" strokeWidth="2" strokeLinejoin="round" />
        <path d={DROP} fill="none" stroke="var(--stamp)" strokeWidth="1.8" />
      </>}
      {state === 'cancelled' && <>
        <circle cx="16" cy="16" r="13.6" fill="none" stroke="var(--field-border)" strokeWidth="2" strokeDasharray="3.6 3.5" />
        <path d="M11 16h10" stroke="var(--field-border)" strokeWidth="2" strokeLinecap="round" />
      </>}
      {state === 'slot' && <>
        <circle cx="16" cy="16" r="14" fill="none" stroke="var(--field-border)" strokeWidth="1.2" />
        <path d="M8 12.5h16M6.5 16h19M8 19.5h16" stroke="var(--border)" strokeWidth="1" />
      </>}
      {seal && <circle cx="26" cy="6" r="5.5" fill="var(--seal)" stroke="var(--card)" strokeWidth="1.6" />}
    </svg>
  )
}
