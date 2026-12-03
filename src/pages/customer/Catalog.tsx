import ProductArt from '../../components/ProductArt'
import { MinusIcon, PlusIcon } from '../../components/Icons'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { useCartCount } from '../../components/useCartCount'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  getProducts,
  lineLimit,
  productKind,
  unitPriceFor,
  MAX_LINE_QUANTITY,
  subscribeToProducts,
  applyProductChange,
  formatContainerSize,
  formatPrice,
  type Product,
  type ProductChange,
} from '../../lib/api/products'
import { getCart, removeOneFromCart, tryAddToCart } from '../../lib/cart'
import { Link } from 'react-router-dom'
import { orderableStations, stationArea, feeText, hoursText, minimumText, openStatus } from '../../lib/stations'
import { useStation } from '../../components/useStation'
import { cartSubtotal } from '../../lib/pricing'

export default function Catalog() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [feedback, setFeedback] = useState<{ added: boolean; message: string } | null>(null)
  // Products whose price a live update just changed; each one flashes once.
  const [repriced, setRepriced] = useState<ReadonlySet<number>>(new Set())
  const cartCount = useCartCount()
  const primaryStation = useStation()
  const status = openStatus(primaryStation)
  const cart = getCart()
  const listedProducts = products.filter(product => product.listed !== false)
  const cartTotal = cartSubtotal(cart.map(item => ({
    product: products.find(product => product.id === item.product.id) ?? item.product,
    quantity: item.quantity,
  })))
  // The Add button of a product whose last unit was just removed, so keyboard and
  // screen reader users land on it instead of losing their place.
  const addButtons = useRef(new Map<number, HTMLButtonElement | null>())
  const focusAdd = useRef<number | null>(null)

  // Runs after every render, so it lands right after the stepper turns back into Add.
  useEffect(() => {
    if (focusAdd.current === null) return
    addButtons.current.get(focusAdd.current)?.focus()
    focusAdd.current = null
  })

  useEffect(() => {
    let active = true
    const pendingChanges: ProductChange[] = []
    const loadingRef = { current: true }
    // Prices as last shown, to spot a live price change.
    const prices = new Map<number, number>()

    const subscription = subscribeToProducts((change) => {
      if (!active) return

      if (loadingRef.current) {
        pendingChanges.push(change)
      } else {
        if (change.type === 'upsert') {
          const { id, price } = change.product
          if (prices.has(id) && prices.get(id) !== price) {
            setRepriced((ids) => new Set(ids).add(id))
          }
          prices.set(id, price)
        }
        setProducts((current) =>
          applyProductChange(current, change),
        )
      }
    })

    async function loadProducts() {
      try {
        const result = await getProducts()

        if (!active) return

        const updated = pendingChanges.reduce(
          (current, change) =>
            applyProductChange(current, change),
          result,
        )

        updated.forEach((product) => prices.set(product.id, product.price))
        setProducts(updated)
        setError(null)
      } catch {
        if (active) {
          setError('Unable to load products. Please try again.')
        }
      } finally {
        loadingRef.current = false

        if (active) {
          setLoading(false)
        }
      }
    }

    void loadProducts()

    return () => {
      active = false
      subscription()
    }
  }, [loadAttempt])

  useEffect(() => {
    if (!feedback?.added) return
    const timeout = window.setTimeout(() => setFeedback(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [feedback])

  function handleAddToCart(product: Product) {
    const result = tryAddToCart(product)
    if (result !== 'added') {
      setFeedback({
        added: false,
        message: result === 'limit'
          ? `You can order at most ${lineLimit(product)} of ${product.name} at a time.`
          : result === 'stock'
            ? `All ${product.stock} available units of ${product.name} are already in your cart.`
            : `${product.name} is out of stock right now.`,
      })
      return
    }
    const quantity = getCart().find(item => item.product.id === product.id)?.quantity ?? 0
    const closedNote = status && !status.open
      ? ` The station is closed now; ${status.label.replace(/^Closed,? ?/, '') || 'orders resume when it opens'}.`
      : ''
    setFeedback({ added: true, message: `Added ${quantity} × ${product.name}.${closedNote}` })
  }

  function handleRemoveOne(product: Product) {
    const wasLast = (getCart().find(item => item.product.id === product.id)?.quantity ?? 0) <= 1
    removeOneFromCart(product.id)
    setFeedback(null)
    if (wasLast) focusAdd.current = product.id
  }

  return (
    <main className="page catalog">
      <header className="catalog-hero">
        {primaryStation.photo && (
          <div className="catalog-hero-photo">
            <img src={primaryStation.photo} alt={`${primaryStation.name} storefront`} width="930" height="610" />
          </div>
        )}
        <div className="catalog-hero-body">
          {status && (
            <p className="catalog-open station-open" data-open={status.open}><strong>{status.label}</strong></p>
          )}
          <h1>{primaryStation.name}</h1>
          <p>{stationArea(primaryStation)}</p>
          <ul className="catalog-facts" aria-label="Delivery details">
            {[feeText(primaryStation), minimumText(primaryStation), hoursText(primaryStation)]
              .filter((fact): fact is string => Boolean(fact))
              .map(fact => <li key={fact}>{fact}</li>)}
          </ul>
          {orderableStations.length > 1 && <Link className="catalog-change" to="/stations">Change station</Link>}
        </div>
      </header>

      {status && !status.open && (
        <div className="notice notice-attention">
          <p>You can fill your cart now. The station only takes orders during its hours.</p>
        </div>
      )}

      {loading ? (
        <div className="card card-section"><Skeleton label="Loading products..." /></div>
      ) : error ? (
        <ErrorCard message={error} onRetry={() => {
          setLoading(true)
          setLoadAttempt(attempt => attempt + 1)
        }} />
      ) : listedProducts.length === 0 ? (
        <EmptyState message="No products available yet.">
          <Link className="btn" to="/stations">Browse stations</Link>
        </EmptyState>
      ) : (
        <ul className="product-grid" role="list">
          {listedProducts.map((product, index) => {
            const inCart = cart.find(item => item.product.id === product.id)?.quantity ?? 0
            const unavailable = !product.available || product.stock <= 0
            const atStockLimit = !unavailable && inCart >= product.stock
            const atCap = !unavailable && !atStockLimit && inCart >= lineLimit(product)
            const atLimit = atStockLimit || atCap
            const kind = productKind(product)
            const reasonId = `product-reason-${product.id}`
            const bulk = (product.tiers ?? []).filter(tier => tier.unitPrice < product.price)
            // Plenty in stock is the default, so only the exceptions are worth saying.
            const lowStock = !unavailable && product.stock <= 5
            const stockText = unavailable ? 'Out of stock' : lowStock ? `Only ${product.stock} left` : null
            return (
              <li key={product.id} className="rise" style={{ '--delay': `${Math.min(index, 8) * 60}ms` } as CSSProperties}>
                <article className={unavailable ? 'product-card lift is-unavailable' : 'product-card lift'}>
                  <div className="product-card-art">
                    <ProductArt name={product.name} containerSize={product.containerSize} kind={kind} />
                    {/* The label is drawn by CSS from data-kind; the card text below says it in words. */}
                    <span className="product-kind-tag" data-kind={kind} aria-hidden="true" />
                  </div>
                  <div className="product-card-body">
                    <div className="product-card-title">
                      <h2>{product.name}</h2>
                      <p
                        key={product.price}
                        className={repriced.has(product.id) ? 'price price-flash' : 'price'}
                      >
                        {formatPrice(product.price)} each
                      </p>
                    </div>
                    <p className="product-kind" data-kind={kind}>
                      <strong>{kind === 'refill' ? 'Refill' : 'New container with water'}</strong>
                      {' · '}<span>{formatContainerSize(product.containerSize)}</span>
                    </p>
                    <p className="product-kind-note">
                      {kind === 'refill'
                        ? 'Have your empty jug ready. The rider swaps it for a full one.'
                        : 'Includes a new container, so there is nothing to swap.'}
                    </p>
                    {product.description && <p className="product-description">{product.description}</p>}
                    {bulk.map(tier => (
                      <p key={tier.minQuantity} className="price-bulk">
                        {tier.minQuantity}+ at {formatPrice(tier.unitPrice)} each (bulk price)
                      </p>
                    ))}
                    {inCart > 1 && unitPriceFor(product, inCart) < product.price && (
                      <p className="price-bulk">
                        Your cart: {inCart} × {formatPrice(unitPriceFor(product, inCart))} (bulk price)
                      </p>
                    )}
                    <div className="product-buy">
                      {stockText && <p id={reasonId} className="product-stock" data-stock={unavailable ? 'out' : 'low'}>{stockText}</p>}
                      <div className="stepper" role="group" aria-label={`${product.name} quantity`}>
                        {inCart > 0 && (
                          <button
                            type="button"
                            className="stepper-minus"
                            aria-label={`Remove one ${product.name}`}
                            onClick={() => handleRemoveOne(product)}
                          >
                            <MinusIcon />
                          </button>
                        )}
                        {inCart > 0 && (
                          <span className="stepper-quantity">
                            {inCart}<span className="sr-only"> in your cart</span>
                          </span>
                        )}
                        <button
                          type="button"
                          className={inCart > 0 ? undefined : 'stepper-add'}
                          ref={element => { addButtons.current.set(product.id, element) }}
                          aria-label={`Add to Cart: ${product.name}`}
                          aria-describedby={unavailable ? reasonId : atLimit ? `${reasonId}-limit` : undefined}
                          disabled={unavailable || atLimit}
                          onClick={() => handleAddToCart(product)}
                        >
                          {inCart > 0 ? <PlusIcon /> : <><PlusIcon size={18} />Add</>}
                        </button>
                      </div>
                      {atStockLimit && <p id={`${reasonId}-limit`} className="basis-full">All available units are in your cart.</p>}
                      {atCap && <p id={`${reasonId}-limit`} className="basis-full">You can order at most {Math.min(lineLimit(product), MAX_LINE_QUANTITY)} at a time.</p>}
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      <div role="status" aria-atomic="true">
        {feedback && (feedback.added ? (
          <div className="cart-toast">
            <div>
              <strong>Added</strong>
              <span>{feedback.message}</span>
            </div>
            <Link to="/cart">View cart</Link>
          </div>
        ) : (
          <div className="notice notice-attention mt-4"><p>{feedback.message}</p></div>
        ))}
      </div>

      {cartCount > 0 && (
        <div className="sticky-bar">
          <Link className="cart-bar" to="/cart">
            <span>{cartCount} {cartCount === 1 ? 'item' : 'items'} · {formatPrice(cartTotal)}</span>
            <strong>View cart</strong>
          </Link>
        </div>
      )}
    </main>
  )
}
