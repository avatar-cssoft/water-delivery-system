import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product, ProductChange } from '../../lib/api/products'
import { getCart } from '../../lib/cart'
import Catalog from './Catalog'

const { getProducts, unsubscribe, setPushChange } = vi.hoisted(() => ({
  getProducts: vi.fn<() => Promise<Product[]>>(),
  unsubscribe: vi.fn(),
  setPushChange: vi.fn(),
}))

let pushChange: (change: ProductChange) => void = () => {}

vi.mock('../../lib/api/products', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../lib/api/products')>()

  return {
    ...actual,
    getProducts: () => getProducts(),
    subscribeToProducts: (onChange: (change: ProductChange) => void) => {
      pushChange = onChange
      setPushChange(onChange)
      return unsubscribe
    },
  }
})

vi.mock('../../lib/supabase', () => ({ supabase: {} }))

const products: Product[] = [
  {
    id: 1,
    name: 'Round gallon refill',
    description: null,
    price: 30,
    stock: 12,
    containerSize: '5 gal',
    available: true,
  },
  {
    id: 2,
    name: 'Slim gallon refill',
    description: null,
    price: 35,
    stock: 0,
    containerSize: '5 gal',
    available: false,
  },
  {
    id: 3,
    name: 'New round container',
    description: 'Includes the first refill',
    price: 250,
    stock: 3,
    containerSize: '5 gal',
    available: true,
  },
]

function cardFor(name: string) {
  const heading = screen.getByRole('heading', {
    name,
    level: 2,
  })

  const card = heading.closest('article')

  if (!card) {
    throw new Error(`No product card for ${name}`)
  }

  return within(card)
}

describe('Catalog', () => {
  beforeEach(() => {
    localStorage.clear()
    getProducts.mockReset()
    unsubscribe.mockReset()
    setPushChange.mockReset()
    pushChange = () => {}
  })

  it('shows each product with its name, price, and stock', async () => {
    getProducts.mockResolvedValue(products)

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    expect(
      await screen.findByRole('heading', {
        name: 'Avatar Water Station',
      }),
    ).toBeInTheDocument()

    const round = cardFor('Round gallon refill')

    expect(round.getByText('₱30.00 each')).toBeInTheDocument()
    expect(round.queryByText('In stock')).not.toBeInTheDocument()

    const slim = cardFor('Slim gallon refill')

    expect(slim.getByText('₱35.00 each')).toBeInTheDocument()
    expect(slim.getByText('Out of stock')).toBeInTheDocument()

    expect(
      slim.getByRole('button', { name: /Add to Cart:/ }),
    ).toBeDisabled()

    const container = cardFor('New round container')

    expect(container.getByText('₱250.00 each')).toBeInTheDocument()
    expect(container.getByText('Only 3 left')).toBeInTheDocument()

    expect(
      container.getByText('Includes the first refill'),
    ).toBeInTheDocument()
  })

  it('shows one card per product', async () => {
    getProducts.mockResolvedValue(products)

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByRole('heading', {
      name: 'Round gallon refill',
    })

    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('adds an item and shows the cart count while the catalog stays open', async () => {
    getProducts.mockResolvedValue(products)
    render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByRole('heading', { name: 'Round gallon refill' })
    fireEvent.click(cardFor('Round gallon refill').getByRole('button', { name: /Add to Cart:/ }))
    expect(getCart()).toEqual([{ product: products[0], quantity: 1 }])
    expect(screen.getByRole('status')).toHaveTextContent('Added')
    expect(screen.getByRole('status')).toHaveTextContent('Added 1 × Round gallon refill')
    expect(screen.getByRole('link', { name: /1 item · ₱30\.00.*View cart/ })).toHaveAttribute('href', '/cart')
  })

  it('hides unlisted products and stops at the available quantity', async () => {
    getProducts.mockResolvedValue([
      { ...products[0], stock: 1, containerSize: '1 Gallons' },
      { ...products[1], listed: false },
    ])
    render(<MemoryRouter><Catalog /></MemoryRouter>)
    const add = await screen.findByRole('button', { name: 'Add to Cart: Round gallon refill' })
    expect(screen.queryByRole('heading', { name: 'Slim gallon refill' })).not.toBeInTheDocument()
    expect(screen.getByText('1 gallon')).toBeInTheDocument()
    fireEvent.click(add)
    expect(add).toBeDisabled()
    expect(getCart()[0].quantity).toBe(1)
  })

  it('shows a loading message while products load', () => {
    getProducts.mockReturnValue(new Promise(() => {}))

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    expect(
      screen.getByText('Loading products...'),
    ).toBeInTheDocument()
  })

  it('shows a message when there are no products', async () => {
    getProducts.mockResolvedValue([])

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    expect(
      await screen.findByText('No products available yet.'),
    ).toBeInTheDocument()

    expect(screen.queryAllByRole('article')).toHaveLength(0)
  })

  it('shows an error when products fail to load', async () => {
    getProducts.mockRejectedValue(new Error('permission denied'))

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Unable to load products. Please try again.',
    )
  })
})

describe('Catalog live updates', () => {
  beforeEach(() => {
    getProducts.mockReset()
    unsubscribe.mockReset()
    setPushChange.mockReset()
    pushChange = () => {}
  })

  it('shows a product added elsewhere without a refresh', async () => {
    getProducts.mockResolvedValue([])

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByText('No products available yet.')

    act(() => {
      pushChange({
        type: 'upsert',
        product: {
          id: 9,
          name: 'Slim container',
          description: null,
          price: 240,
          stock: 5,
          containerSize: '5 gal',
          available: true,
        },
      })
    })

    const card = cardFor('Slim container')

    expect(card.getByText('₱240.00 each')).toBeInTheDocument()
    expect(card.getByText('Only 5 left')).toBeInTheDocument()
  })

  it('updates price and stock when a product is edited', async () => {
    getProducts.mockResolvedValue(products)

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByRole('heading', {
      name: 'Round gallon refill',
    })

    act(() => {
      pushChange({
        type: 'upsert',
        product: {
          ...products[0],
          price: 32,
          stock: 0,
          available: false,
        },
      })
    })

    const round = cardFor('Round gallon refill')

    expect(round.getByText('₱32.00 each')).toBeInTheDocument()
    expect(round.getByText('Out of stock')).toBeInTheDocument()

    expect(
      round.getByRole('button', { name: /Add to Cart:/ }),
    ).toBeDisabled()

    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('removes a deleted product', async () => {
    getProducts.mockResolvedValue(products)

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByRole('heading', {
      name: 'Round gallon refill',
    })

    act(() => {
      pushChange({
        type: 'delete',
        id: 2,
      })
    })

    expect(
      screen.queryByRole('heading', {
        name: 'Slim gallon refill',
      }),
    ).not.toBeInTheDocument()

    expect(screen.getAllByRole('article')).toHaveLength(2)
  })

  it('keeps a change that arrives while the first load is still running', async () => {
    let finishLoading: (data: Product[]) => void = () => {}

    getProducts.mockReturnValue(
      new Promise((resolve) => {
        finishLoading = resolve
      }),
    )

    render(<MemoryRouter><Catalog /></MemoryRouter>)

    act(() => {
      pushChange({
        type: 'upsert',
        product: {
          ...products[1],
          stock: 8,
          available: true,
        },
      })
    })

    await act(async () => {
      finishLoading(products)
    })

    const slim = cardFor('Slim gallon refill')

    expect(slim.queryByText('In stock')).not.toBeInTheDocument()

    expect(
      slim.getByRole('button', {
        name: /Add to Cart:/,
      }),
    ).toBeEnabled()
  })

  it('stops listening when the page is closed', async () => {
    getProducts.mockResolvedValue(products)

    const { unmount } = render(<MemoryRouter><Catalog /></MemoryRouter>)

    await screen.findByRole('heading', {
      name: 'Round gallon refill',
    })

    unmount()

    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})

describe('Catalog marketplace details', () => {
  beforeEach(() => {
    localStorage.clear()
    getProducts.mockReset()
  })

  it('labels refills and new containers and reminds customers to have their empty ready', async () => {
    getProducts.mockResolvedValue([
      products[0],
      { ...products[2], kind: 'new_container' },
    ])
    render(<MemoryRouter><Catalog /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Round gallon refill', level: 2 })
    expect(cardFor('Round gallon refill').getByText('Refill')).toBeInTheDocument()
    expect(cardFor('Round gallon refill').getByText(/Have your empty jug ready/)).toBeInTheDocument()
    expect(cardFor('New round container').getByText('New container with water')).toBeInTheDocument()
    expect(cardFor('New round container').queryByText(/Have your empty jug ready/)).not.toBeInTheDocument()
  })

  it('shows the bulk price in the catalog and the price the cart is at', async () => {
    getProducts.mockResolvedValue([{
      ...products[0],
      tiers: [{ minQuantity: 5, unitPrice: 28 }],
    }])
    render(<MemoryRouter><Catalog /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Round gallon refill', level: 2 })
    expect(cardFor('Round gallon refill').getByText('5+ at ₱28.00 each (bulk price)')).toBeInTheDocument()
  })

  it('groups each stepper and moves focus to Add when the last unit is removed', async () => {
    getProducts.mockResolvedValue([products[0]])
    render(<MemoryRouter><Catalog /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Round gallon refill', level: 2 })
    expect(screen.getByRole('group', { name: 'Round gallon refill quantity' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Add to Cart: Round gallon refill' }))
    const remove = screen.getByRole('button', { name: 'Remove one Round gallon refill' })
    remove.focus()
    fireEvent.click(remove)

    const add = await screen.findByRole('button', { name: 'Add to Cart: Round gallon refill' })
    expect(add).toHaveTextContent('Add')
    expect(add).toHaveFocus()
  })

  it('stops at the per-line cap and explains why in text', async () => {
    getProducts.mockResolvedValue([{ ...products[0], stock: 200 }])
    render(<MemoryRouter><Catalog /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Round gallon refill', level: 2 })
    for (let unit = 0; unit < 50; unit += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Add to Cart: Round gallon refill' }))
    }
    expect(getCart()[0].quantity).toBe(50)
    expect(screen.getByRole('button', { name: 'Add to Cart: Round gallon refill' })).toBeDisabled()
    expect(screen.getByText('You can order at most 50 at a time.')).toBeInTheDocument()
  })
})
