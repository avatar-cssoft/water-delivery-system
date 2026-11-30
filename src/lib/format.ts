const pesoFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
})

export function formatPrice(price: number): string {
  return pesoFormatter.format(price)
}

/** "07:00" or "07:00:00" to "7:00 AM". */
export function formatClock(value: string): string {
  const [hours, minutes] = value.split(':').map(Number)
  const suffix = hours >= 12 ? 'PM' : 'AM'
  return `${hours % 12 || 12}:${String(minutes ?? 0).padStart(2, '0')} ${suffix}`
}
