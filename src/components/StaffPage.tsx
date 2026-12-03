import type { ReactNode } from 'react'

type StaffPageProps = {
  title: string
  description?: string
  /** Buttons or links that sit beside the title (stack under it on phones). */
  actions?: ReactNode
  /** Single-column form pages. */
  narrow?: boolean
  children?: ReactNode
}

/** One shell for every admin and employee page: a single main landmark, one h1, an optional line of context. */
export default function StaffPage({ title, description, actions, narrow, children }: StaffPageProps) {
  return (
    <main className={`page staff-page${narrow ? ' page-column' : ''}`}>
      <header className="staff-head">
        <div className="staff-head-text">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="staff-head-actions">{actions}</div>}
      </header>
      {children}
    </main>
  )
}
