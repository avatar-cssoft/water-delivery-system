import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProducts } from '../lib/api/products'
import { addOrderToCart } from '../lib/cart'
import type { OrderDetails } from '../lib/orders'

/**
 * Puts a past order's items back in the cart and opens it, telling the customer about
 * anything that is out of stock or no longer sold. `key` identifies which button is busy
 * or showing a problem when a page has several.
 */
export function useReorder() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState<number | null>(null)
  const [problem, setProblem] = useState<{ key: number; message: string } | null>(null)

  async function reorder(key: number, items: OrderDetails['items'], source = 'your last order') {
    setBusy(key)
    setProblem(null)
    try {
      const { added, missed } = addOrderToCart(items, await getProducts())
      if (added === 0) {
        setProblem({ key, message: 'None of those items can be added right now. Check your cart or the station’s stock.' })
        return
      }
      navigate('/cart', missed > 0 ? {
        state: {
          notice: `Added ${added} of ${added + missed} from ${source}. ${missed} ${missed === 1 ? 'item' : 'items'} couldn’t be added because ${missed === 1 ? 'it is' : 'they are'} out of stock or no longer sold.`,
        },
      } : undefined)
    } catch {
      setProblem({ key, message: 'We couldn’t load the station’s products. Check your connection and try again.' })
    } finally {
      setBusy(null)
    }
  }

  return { reorder, busy, problem }
}
