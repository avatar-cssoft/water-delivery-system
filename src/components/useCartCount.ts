import { useSyncExternalStore } from 'react'
import { getCartCount, subscribeToCart } from '../lib/cart'

export function useCartCount(): number {
  return useSyncExternalStore(subscribeToCart, getCartCount)
}
