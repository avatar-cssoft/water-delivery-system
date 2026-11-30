import { useOnlineStatus } from './useOnlineStatus'

/** A banner shown only while the device has no connection. Your cart stays saved. */
export default function OfflineBanner() {
  const online = useOnlineStatus()
  return (
    <div role="status" aria-live="polite">
      {!online && (
        <div className="offline-banner">
          <strong>You’re offline.</strong>{' '}
          <span>Your cart is saved. Ordering and order updates resume when you’re back online.</span>
        </div>
      )}
    </div>
  )
}
