import ProductPhotoPlaceholder from '../../components/ProductPhotoPlaceholder'
import { MinusIcon, PlusIcon } from '../../components/Icons'
import { EmptyState } from '../../components/Feedback'
import { useNavRole } from '../../components/useNavRole'
import { useStation } from '../../components/useStation'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  getCart,
  saveCart,
  removeFromCart,
  restoreLine,
  type CartItem,
} from '../../lib/cart'
import {
  formatContainerSize,
  formatPrice,
  getProducts,
  lineLimit,
  productKind,
  unitPriceFor,
} from '../../lib/api/products'
import { customerLoginPath } from '../../lib/navigation'
import { computeQuote, minimumMessage } from '../../lib/pricing'
import { feeText, primaryStation, stationArea } from '../../lib/stations'

type Removed = { line: CartItem; index: number }

export default function Cart() {
  const { role } = useNavRole()
  const station = useStation()
  // Set by Reorder when part of the last order couldn't be added.
  const reorderNotice = (useLocation().state as { notice?: string } | null)?.notice
  const [items, setItems] = useState<CartItem[]>(getCart)
  const [checkingStock, setCheckingStock] = useState(() => getCart().length > 0)
  const [stockMessage, setStockMessage] = useState('')
  // The price each product had in the cart before today's price replaced it.
  const [oldPrices, setOldPrices] = useState<ReadonlyMap<number, number>>(new Map())
  // What each line's stock was before the refresh, for the ones that changed.
  const [oldStock, setOldStock] = useState<ReadonlyMap<number, number>>(new Map())
  const [removed, setRemoved] = useState<Removed | null>(null)
  const undoButton = useRef<HTMLButtonElement>(null)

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
      const priceChanged = current.filter((item, index) => item.product.price !== refreshed[index].product.price)
      const stockChanged = current.filter((item, index) => item.product.stock !== refreshed[index].product.stock)
      if (priceChanged.length > 0) setOldPrices(new Map(priceChanged.map(item => [item.product.id, item.product.price])))
      if (stockChanged.length > 0) setOldStock(new Map(stockChanged.map(item => [item.product.id, item.product.stock])))
      if (priceChanged.length > 0 || stockChanged.length > 0) {
        setStockMessage(priceChanged.length > 0
          ? 'Prices have changed. Review your updated total before checkout.'
          : 'Availability has changed. Review the highlighted items before checkout.')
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
    product.listed === false || !product.available || quantity > lineLimit(product),
  )

  function updateQuantity(productId: number, quantity: number) {
    const product = items.find(item => item.product.id === productId)?.product
    if (!product || !Number.isInteger(quantity) || quantity < 1) return
    if (quantity > product.stock) {
      setStockMessage(`Only ${product.stock} units of ${product.name} are available.`)
      return
    }
    if (quantity > lineLimit(product)) {
      setStockMessage(`You can order at most ${lineLimit(product)} of ${product.name} at a time.`)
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
    const index = items.findIndex(item => item.product.id === productId)
    if (index === -1) return
    setRemoved({ line: items[index], index })
    removeFromCart(productId)
    setItems(getCart())
  }

  function handleUndo() {
    if (!removed) return
    restoreLine(removed.line, removed.index)
    setItems(getCart())
    setRemoved(null)
  }

  // The final fee depends on the address, so checkout works it out. Once the station's real
  // fees have loaded we show the ground-floor figure here as an estimate.
  const live = station !== primaryStation && station.deliveryFee != null
  const quote = computeQuote(station, items, '', 0)
  const floorFee = station.floorSurcharge ? formatPrice(station.floorSurcharge) : null
  const minimumNotice = minimumMessage(quote)

  return (
    <main className="page page-column cart">
      <header className="page-heading">
        <h1>My cart</h1>
        {items.length > 0 && <Link className="btn-text" to={station.storefront ?? '/stations'}>Continue shopping</Link>}
      </header>
      {reorderNotice && <div className="notice notice-attention mb-4" role="alert"><p>{reorderNotice}</p></div>}
      <div role="status">
        {stockMessage && <div className="notice notice-attention mb-4"><p>{stockMessage}</p></div>}
        {removed && (
          <div className="notice mb-4 undo-notice">
            <p>Removed {removed.line.product.name} from your cart.</p>
            <button ref={undoButton} type="button" className="btn btn-secondary" onClick={handleUndo}>Undo</button>
          </div>
        )}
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
                <h2 id="cart-station">{station.name}</h2>
                <p>{stationArea(station)}</p>
              </div>
            </div>
            <ul className="line-rows" aria-label="Cart items" role="list">
              {items.map(({ product, quantity }) => {
                const gone = product.listed === false || !product.available
                const oldPrice = oldPrices.get(product.id)
                const earlierStock = oldStock.get(product.id)
                const unit = unitPriceFor(product, quantity)
                const bulk = unit < product.price
                const limit = lineLimit(product)
                const kind = productKind(product)
                return (
                  <li key={product.id} className={oldPrice !== undefined || earlierStock !== undefined ? 'line-row is-changed' : 'line-row'}>
                    <ProductPhotoPlaceholder />
                    <div className="product-info">
                      <h3>{product.name}</h3>
                      <p className="tabular">
                        {kind === 'refill' ? 'Refill' : 'New container with water'} · {formatContainerSize(product.containerSize)} · {formatPrice(product.price)} each
                      </p>
                      {bulk && (
                        <p className="price-bulk tabular">{quantity} × {formatPrice(unit)} (bulk price)</p>
                      )}
                      {kind === 'refill' && <p className="product-kind-note">Have your empty jug ready for the swap.</p>}
                      {oldPrice !== undefined && (
                        <p className="line-notice">Price changed from {formatPrice(oldPrice)} to {formatPrice(product.price)}.</p>
                      )}
                      {earlierStock !== undefined && !gone && (
                        <p className="line-notice">Stock changed from {earlierStock} to {product.stock}.</p>
                      )}
                      {gone
                        ? <p className="line-notice">Currently unavailable. Remove this item to continue.</p>
                        : quantity > limit && <p className="line-notice">Only {limit} can be ordered. Reduce the quantity to continue.</p>}
                    </div>
                    <p className="line-total">{formatPrice(unit * quantity)}</p>
                    <div className="line-controls">
                      <button
                        type="button"
                        className="btn-text"
                        aria-label={`Remove ${product.name}`}
                        onClick={() => handleRemove(product.id)}
                      >
                        Remove
                      </button>
                      <div className="stepper" role="group" aria-label={`${product.name} quantity`}>
                        <button
                          type="button"
                          className="stepper-minus"
                          aria-label={`Decrease quantity of ${product.name}`}
                          disabled={checkingStock || gone || quantity <= 1}
                          // Above the limit, one press goes straight down to what's allowed.
                          onClick={() => updateQuantity(product.id, Math.min(quantity - 1, limit))}
                        >
                          <MinusIcon />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max={limit}
                          step="1"
                          value={quantity}
                          disabled={checkingStock || gone}
                          aria-label={`Quantity for ${product.name}`}
                          onChange={(event) => updateQuantity(product.id, event.target.valueAsNumber)}
                        />
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${product.name}`}
                          disabled={checkingStock || gone || quantity >= limit}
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
                <div><dt>Subtotal</dt><dd>{formatPrice(quote.subtotal)}</dd></div>
                <div>
                  <dt>Delivery</dt>
                  <dd>{live ? (quote.deliveryFee === 0 ? 'Free' : formatPrice(quote.deliveryFee)) : 'Set at checkout'}</dd>
                </div>
                {live && (
                  <div className="grand-total">
                    <dt>Estimated total, ground floor</dt>
                    <dd>{formatPrice(quote.total)}</dd>
                  </div>
                )}
              </dl>
              <p className="muted-note">
                {live
                  ? <>{floorFee ? `+ ${floorFee} per floor up. ` : ''}Your barangay and floor decide the final fee, set at checkout before you place your order.</>
                  : <>{feeText(station) ? `${feeText(station)} to most barangays. ` : ''}Your barangay and floor decide the final fee, and you’ll see it before you place your order.</>}
              </p>
              {minimumNotice && <div className="notice notice-attention"><p role="status">{minimumNotice}</p></div>}
            </div>
          </section>
          <div className="sticky-bar">
            {checkingStock ? <div className="notice"><p role="status">Checking availability…</p></div>
              : hasUnavailableItems ? <div className="notice notice-attention"><p>Update your cart to continue.</p></div>
                : minimumNotice ? <div className="notice notice-attention"><p>{minimumNotice}</p></div>
                  : role === 'guest'
                    ? <Link className="btn btn-block checkout-submit" to={customerLoginPath('/checkout')}>Log in to check out</Link>
                    : <Link className="btn btn-block checkout-submit" to="/checkout">Checkout</Link>}
          </div>
        </>
      )}
    </main>
  )
}
