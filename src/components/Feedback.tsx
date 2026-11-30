import type { ReactNode } from 'react'
import Stamp from './Stamp'

/** Placeholder rows while something loads; `label` is what screen readers hear. */
export function Skeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="skeleton" role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => <i key={index} aria-hidden="true" />)}
    </div>
  )
}

export function ErrorCard({ message, retryLabel = 'Try again', onRetry }: {
  message: string
  retryLabel?: string
  onRetry?: () => void
}) {
  return (
    <div className="notice notice-error">
      <p role="alert">{message}</p>
      {onRetry && <button type="button" className="btn btn-secondary" onClick={onRetry}>{retryLabel}</button>}
    </div>
  )
}

/** A large empty stamp, one sentence and one action. */
export function EmptyState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <Stamp state="slot" size={96} />
      <p>{message}</p>
      {children}
    </div>
  )
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p className="field-error" id={id} role="alert">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 7.5v5.5M12 16.5v.1" />
      </svg>
      <span>{children}</span>
    </p>
  )
}
