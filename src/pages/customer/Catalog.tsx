import ProductPhotoPlaceholder from '../../components/ProductPhotoPlaceholder'
import { MinusIcon, PlusIcon } from '../../components/Icons'
import { EmptyState, ErrorCard, Skeleton } from '../../components/Feedback'
import { useCartCount } from '../../components/useCartCount'
import { useEffect, useState } from 'react'
import {
  getProducts,
  subscribeToProducts,
  applyProductChange,
  formatContainerSize,
  formatPrice,
  type Product,
  type ProductChange,
} from '../../lib/api/products'
import { addToCart, getCart, removeOneFromCart } from '../../lib/cart'
import { Link } from 'react-router-dom'
import { primaryStation, stationArea } from '../../lib/stations'

export default function Catalog() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [feedback, setFeedback] = useState<{ added: boolean; message: string } | null>(null)
  // Products whose price a live update just changed; each one flashes once.
  const [repriced, setRepriced] = useState<ReadonlySet<number>>(new Set())
  const cartCount = useCartCount()
  const cart = getCart()
  const listedProducts = products.filter(product => product.listed !== false)
  const cartTotal = cart.reduce((sum, item) => {
    const current = products.find(product => product.id === item.product.id) ?? item.product
    return sum + current.price * item.quantity
  }, 0)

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
    if (!addToCart(product)) {
      setFeedback({ added: false, message: `You can’t add more ${product.name} to your cart right now.` })
      return
    }
    const quantity = getCart().find(item => item.product.id === product.id)?.quantity ?? 0
    setFeedback({ added: true, message: `Added ${quantity} × ${product.name}` })
  }

  function handleRemoveOne(product: Product) {
    removeOneFromCart(product.id)
    setFeedback(null)
  }

  return (
    <main className="page page-column catalog">
      <div className="card">
        <header className="station-strip">
          <div>
            <h1>{primaryStation.name}</h1>
            <p>{stationArea(primaryStation)}</p>
          </div>
          <Link to="/stations">Change station</Link>
        </header>

        {loading ? (
          <div className="card-section"><Skeleton label="Loading products..." /></div>
        ) : error ? (
          <div className="card-section">
            <ErrorCard message={error} onRetry={() => {
              setLoading(true)
              setLoadAttempt(attempt => attempt + 1)
            }} />
          </div>
        ) : listedProducts.length === 0 ? (
          <EmptyState message="No products available yet.">
            <Link className="btn" to="/stations">Browse stations</Link>
          </EmptyState>
        ) : (
          <ul className="product-rows" role="list">
            {listedProducts.map(product => {
              const inCart = cart.find(item => item.product.id === product.id)?.quantity ?? 0
              const unavailable = !product.available || product.stock <= 0
              const atLimit = !unavailable && inCart >= product.stock
              return (
                <li key={product.id}>
                  <article className={unavailable ? 'product-row is-unavailable' : 'product-row'}>
                    <ProductPhotoPlaceholder />
                    <div className="product-info">
                      <h2>{product.name}</h2>
                      <p>{formatContainerSize(product.containerSize)}</p>
                      {product.description && <p>{product.description}</p>}
                      <p
                        key={product.price}
                        className={repriced.has(product.id) ? 'price price-flash' : 'price'}
                      >
                        {formatPrice(product.price)} each
                      </p>
                    </div>
                    <div className="product-buy">
                      <p>{unavailable ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}</p>
                      <div className="stepper">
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
                          aria-label={`Add to Cart: ${product.name}`}
                          disabled={unavailable || atLimit}
                          onClick={() => handleAddToCart(product)}
                        >
                          {inCart > 0 ? <PlusIcon /> : 'Add'}
                        </button>
                      </div>
                      {atLimit && <p className="basis-full">All available units are in your cart.</p>}
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </div>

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
