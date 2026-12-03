type PasswordToggleProps = {
  controls: string
  visible: boolean
  onToggle: () => void
}

/** Eye button that sits inside a `.password-field`, next to the input it controls. */
function PasswordToggle({ controls, visible, onToggle }: PasswordToggleProps) {
  return (
    <button
      type="button"
      aria-controls={controls}
      aria-label={visible ? 'Hide password' : 'Show password'}
      onClick={onToggle}
    >
      <svg className="block" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
        {visible && <path d="M3 3l18 18" />}
      </svg>
    </button>
  )
}

export default PasswordToggle
