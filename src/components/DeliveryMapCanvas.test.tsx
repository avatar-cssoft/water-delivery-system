import { act, fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DeliveryMapCanvas from './DeliveryMapCanvas'

const hostile = '<img src=x onerror=alert(1)>Maria'

describe('DeliveryMapCanvas', () => {
  it('shows database text in map tooltips as text, never as markup', async () => {
    const { container } = render(
      <DeliveryMapCanvas markers={[{ latitude: 16.41, longitude: 120.59, label: hostile }]} />,
    )
    const marker = container.querySelector('.leaflet-marker-icon')
    expect(marker).not.toBeNull()
    await act(async () => { fireEvent.mouseOver(marker!) })

    const tooltip = container.querySelector('.leaflet-tooltip')
    expect(tooltip).not.toBeNull()
    expect(tooltip!.querySelector('img')).toBeNull()
    expect(tooltip!.textContent).toBe(hostile)
    // The accessible name is an attribute, so it can't carry markup either.
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(marker!.getAttribute('title') ?? '').toBe(hostile)
  })
})
