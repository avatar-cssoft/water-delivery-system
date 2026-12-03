import { Component, type ErrorInfo, type ReactNode } from 'react'
import Stamp from './Stamp'
import { appPath } from '../lib/navigation'
import { isChunkLoadError, reloadOnceForStaleChunk } from '../lib/staleChunk'

type Props = {
  children: ReactNode
  // When this changes (for example the route), a shown error is cleared.
  resetKey?: string
}

type State = { error: Error | null }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('The page crashed', error, info.componentStack)
    // A stale tab after a deploy: fetch the new build once.
    if (isChunkLoadError(error)) reloadOnceForStaleChunk()
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    const stale = isChunkLoadError(error)
    // A plain link, not a router Link, so this also works outside the router.
    return (
      <main className="page page-column">
        <div className="empty-state" role="alert">
          <Stamp state="slot" size={96} />
          <h1>{stale ? 'A new version is available' : 'Something went wrong'}</h1>
          <p>
            {stale
              ? 'Reload the page to get the latest version.'
              : 'Reload the page to try again. If it keeps happening, go back home.'}
          </p>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            Reload
          </button>
          <a className="btn btn-secondary" href={appPath('/')}>Go home</a>
        </div>
      </main>
    )
  }
}
