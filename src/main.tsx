import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary'
import { startCartSession } from './lib/cartSession'
import { installStaleChunkRecovery } from './lib/staleChunk'

startCartSession()
installStaleChunkRecovery()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Last resort: the app has its own boundary around the routes. */}
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
