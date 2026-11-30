import ProductPhotoPlaceholder from '../../components/ProductPhotoPlaceholder'
import { MinusIcon, PlusIcon } from '../../components/Icons'
import { EmptyState } from '../../components/Feedback'
import { useNavRole } from '../../components/useNavRole'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  getCart,
  saveCart,
  removeFromCart,
  type CartItem,
} from '../../lib/cart'
import { formatContainerSize, formatPrice, getProducts } from '../../lib/api/products'
import { customerLoginPath } from '../../lib/navigation'
import { primaryStation, stationArea } from '../../lib/stations'

export default function Cart() {
  const { role } = useNavRole()
  // Set by Reorder when part of the last order couldn't be added.
  const reorderNotice = (useLocation().state as { notice?: string } | null)?.notice
  const [items, setItems] = useState<CartItem[]>(getCart)
  const [checkingStock, setCheckingStock] = useState(() => getCart().length > 0)
  const [stockMessage, setStockMessage] = useState('')
  // The price each product had in the cart before today's price replaced it.
  const [oldPrices, setOldPrices] = useState<ReadonlyMap<number, number>>(new Map())

  useEffect(() => {
    if (getCart().length === 0) return
    let active = true
    void getProducts().then(products => {
      if (!active) return
      const byId = new Map(products.map(product => [product.id, product]))
      const current = getCart()
      const refreshed = current.map(item => ({
        ...item,
        product: byId.get(item.product.id) ?? { ...item.product, stock: 0, available: false },
      }))
      const changed = current.filter((item, index) => item.product.price !== refreshed[index].product.price)
      if (changed.length > 0) {
        setOldPrices(new Map(changed.map(item => [item.product.id, item.product.price])))
        setStockMessage('Prices have changed. Review your updated total before checkout.')
      }
      saveCart(refreshed)
      setItems(refreshed)
    }).catch(() => {
      if (active) setStockMessage('We couldn’t refresh availability. We’ll check it at checkout.')
    }).finally(() => {
      if (active) setCheckingStock(false)
    })
    return () => { active = false }
  }, [])

  const hasUnavailableItems = items.some(({ product, quantity }) =>
    product.listed === false || !product.available || quantity > product.stock,
  )

  function updateQuantity(productId: number, quantity: number) {
    const product = items.find(item => item.product.id === productId)?.product
    if (!product || !Number.isInteger(quantity) || quantity < 1) return
    if (quantity > product.stock) {
      setStockMessage(`Only ${product.stock} units of ${product.name} are available.`)
      return
    }
    setStockMessage('')

    const updated = items.map((item) =>
      item.product.id === productId
        ? { ...item, quantity }
        : item,
    )

    setItems(updated)
    saveCart(updated)
  }

  function handleRemove(productId: number) {
    removeFromCart(productId)
    setItems(getCart())
  }

  const total = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  )

  return (
    <main className="page page-column cart">
      <header className="page-heading">
        <h1>My cart</h1>
        {items.length > 0 && <Link className="btn-text" to={primaryStation.storefront ?? '/stations'}>Continue shopping</Link>}
      </header>
      {reorderNotice && <div className="notice notice-attention mb-4"><p>{reorderNotice}</p></div>}
      <div role="status">
        {stockMessage && <div className="notice notice-attention mb-4"><p>{stockMessage}</p></div>}
      </div>

      {items.length === 0 ? (
        <EmptyState message="Your cart is empty">
          <Link className="btn" to="/stations">Browse stations</Link>
        </EmptyState>
      ) : (
        <>
          {/* One card per station; every product belongs to the one station today. */}
          <section className="card" aria-labelledby="cart-station">
            <div className="station-strip">
              <div>
                <h2 id="cart-station">{primaryStation.name}</h2>
                <p>{stationArea(primaryStation)}</p>
              </div>
            </div>
            <ul className="line-rows" aria-label="Cart items" role="list">
              {items.map(({ product, quantity }) => {
                const gone = product.listed === false || !product.available
                const oldPrice = oldPrices.get(product.id)
                return (
                  <li key={product.id} className="line-row">
                    <ProductPhotoPlaceholder />
                    <div className="product-info">
                      <h3>{product.name}</h3>
                      <p className="tabular">{formatContainerSize(product.containerSize)} · {formatPrice(product.price)} each</p>
                      {oldPrice !== undefined && (
                        <p className="line-notice">Price changed from {formatPrice(oldPrice)} to {formatPrice(product.price)}.</p>
                      )}
                      {gone
                        ? <p className="line-notice">Currently unavailable. Remove this item to continue.</p>
                        : quantity > product.stock && <p className="line-notice">Only {product.stock} available. Reduce the quantity to continue.</p>}
                    </div>
                    <p className="line-total">{formatPrice(product.price * quantity)}</p>
                    <div className="line-controls">
                      <button
                        type="button"
                        className="btn-text"
                        aria-label={`Remove ${product.name}`}
                        onClick={() => handleRemove(product.id)}
                      >
                        Remove
                      </button>
                      <div className="stepper">
                        <button
                          type="button"
                          className="stepper-minus"
                          aria-label={`Decrease quantity of ${product.name}`}
                          disabled={checkingStock || gone || quantity <= 1}
                          // Above the stock level, one press goes straight down to what's available.
                          onClick={() => updateQuantity(product.id, Math.min(quantity - 1, product.stock))}
                        >
                          <MinusIcon />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max={product.stock}
                          step="1"
                          value={quantity}
                          disabled={checkingStock || gone}
                          aria-label={`Quantity for ${product.name}`}
                          onChange={(event) => updateQuantity(product.id, event.target.valueAsNumber)}
                        />
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${product.name}`}
                          disabled={checkingStock || gone || quantity >= product.stock}
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                        >
                          <PlusIcon />
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="card-section border-t border-(--rule)">
              <dl className="totals">
                <div><dt>Subtotal</dt><dd>{formatPrice(total)}</dd></div>
                <div className="grand-total"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
              </dl>
            </div>
          </section>
          <div className="sticky-bar">
            {checkingStock ? <div className="notice"><p role="status">Checking availability…</p></div>
              : hasUnavailableItems ? <div className="notice notice-attention"><p>Update your cart to continue.</p></div>
                : role === 'guest'
                  ? <Link className="btn btn-block checkout-submit" to={customerLoginPath('/checkout')}>Log in to check out</Link>
                  : <Link className="btn btn-block checkout-submit" to="/checkout">Checkout</Link>}
          </div>
        </>
      )}
    </main>
  )
}
