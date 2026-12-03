import { describe, expect, it, vi } from 'vitest'
import { describeLoginError, describeSignUpError } from './authErrors'
import { describeCheckoutError, describePaymentError } from './checkoutErrors'
import { RequestTimeoutError, withTimeout } from './network'
import { titleForPath } from './pageTitles'

// CI has no Supabase env vars, so stub the client these modules import.
vi.mock('./supabase', () => ({ supabase: {} }))

const products = [{ id: 7, name: 'Slim gallon refill' }]

describe('checkout error codes', () => {
  it('names the product that is out of stock', () => {
    const failure = describeCheckoutError({ message: 'CHECKOUT_STOCK', details: '7', hint: 'Slim gallon refill' }, products)
    expect(failure.kind).toBe('stock')
    expect(failure.productId).toBe(7)
    expect(failure.message).toContain('Slim gallon refill is out of stock')
  })

  it('falls back to the hint when the cart no longer lists the product', () => {
    expect(describeCheckoutError({ message: 'CHECKOUT_STOCK', details: '99', hint: 'Old jug' }).message).toContain('Old jug')
  })

  it.each([
    ['CHECKOUT_MINIMUM', '3', 'minimum', 'minimum order is 3 gallons'],
    ['CHECKOUT_ZONE', null, 'zone', 'doesn’t deliver to that barangay'],
    ['CHECKOUT_HOURS', '07:00', 'hours', 'Orders open at 7:00 AM'],
    ['CHECKOUT_QUANTITY', '7', 'quantity', 'at most 50 of Slim gallon refill'],
    ['CHECKOUT_PRICE', null, 'price', 'Prices or fees changed'],
    ['CHECKOUT_LOGIN', null, 'login', 'Log in'],
    ['CHECKOUT_INVALID', null, 'invalid', 'isn’t valid'],
    ['CHECKOUT_PENDING_LIMIT', '3', 'pending_limit', 'already have 3 open orders'],
    ['CHECKOUT_PENDING_LIMIT', null, 'pending_limit', 'several open orders'],
    ['CHECKOUT_INPUT', null, 'input', 'too long'],
  ])('maps %s to a distinct message', (code, details, kind, text) => {
    const failure = describeCheckoutError({ message: code, details }, products)
    expect(failure.kind).toBe(kind)
    expect(failure.message).toContain(text)
  })

  it('treats a dropped connection as retryable, without blaming the cart', () => {
    const failure = describeCheckoutError(new TypeError('Failed to fetch'))
    expect(failure.kind).toBe('network')
    expect(failure.message).toContain('Try placing it again')
  })

  it('maps payment reference errors', () => {
    expect(describePaymentError({ message: 'PAYMENT_REFERENCE_USED' })).toContain('already used')
    expect(describePaymentError({ message: 'PAYMENT_REFERENCE_INVALID' })).toContain('reference number')
  })
})

describe('sign-in and sign-up messages', () => {
  it('never reveals whether an email is already registered', () => {
    const taken = describeSignUpError({ code: 'user_already_exists', message: 'User already registered' })
    const other = describeSignUpError({ code: 'something_new', message: 'Database error saving new user' })
    expect(taken).toBe(other)
    expect(taken).not.toMatch(/user already registered|already exists|database/i)
  })

  it('gives the same login message for a wrong password and an unknown email', () => {
    expect(describeLoginError({ code: 'invalid_credentials', status: 400 }))
      .toBe('The email or password is incorrect. Check both and try again.')
  })

  it('separates a server or network problem from bad credentials', () => {
    expect(describeLoginError({ status: 500, message: 'oops' })).toContain('right now')
    expect(describeLoginError(new TypeError('Failed to fetch'))).toContain('connection')
  })
})

describe('request timeout', () => {
  it('rejects a request that hangs', async () => {
    await expect(withTimeout(new Promise(() => {}), 20)).rejects.toBeInstanceOf(RequestTimeoutError)
  })

  it('passes a fast answer through', async () => {
    await expect(withTimeout(Promise.resolve(5), 20)).resolves.toBe(5)
  })
})

describe('page titles', () => {
  it.each([
    ['/checkout', 'Checkout | Avatar Water Delivery'],
    ['/orders/42/track', 'Track order | Avatar Water Delivery'],
    ['/privacy', 'Privacy notice | Avatar Water Delivery'],
    ['/nowhere', 'Page not found | Avatar Water Delivery'],
  ])('titles %s', (path, title) => {
    expect(titleForPath(path)).toBe(title)
  })

  it('gives every route in the app a different title', () => {
    const paths = ['/', '/stations', '/login', '/register', '/privacy', '/account', '/account/address-logbook',
      '/account/change-password', '/settings', '/accessibility', '/catalog', '/cart', '/checkout', '/orders',
      '/orders/1/track', '/employee', '/employee/orders', '/driver', '/admin', '/admin/orders', '/admin/products']
    const titles = paths.map(titleForPath)
    expect(new Set(titles).size).toBe(titles.length)
  })
})
