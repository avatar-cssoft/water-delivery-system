import { lazy, Suspense, type ComponentProps } from 'react'

const MapCanvas = lazy(() => import('./DeliveryMapCanvas'))

export default function DeliveryMap(props: ComponentProps<typeof MapCanvas>) {
  return (
    <Suspense fallback={<div className="delivery-map" role="status">Loading map...</div>}>
      <MapCanvas {...props} />
    </Suspense>
  )
}
