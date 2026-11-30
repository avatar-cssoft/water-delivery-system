/** How long a customer-page request may take before we stop waiting. */
export const REQUEST_TIMEOUT_MS = 15_000

export class RequestTimeoutError extends Error {
  constructor() {
    super('The request took too long.')
    this.name = 'RequestTimeoutError'
  }
}

/**
 * Settles with the request, or rejects after `ms` so a hung connection can't leave a
 * spinner on screen forever. The request itself is not cancelled: for an order, the
 * checkout request id makes a retry safe.
 */
export function withTimeout<T>(request: PromiseLike<T>, ms: number = REQUEST_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RequestTimeoutError()), ms)
    Promise.resolve(request).then(
      (value) => { clearTimeout(timer); resolve(value) },
      (error) => { clearTimeout(timer); reject(error) },
    )
  })
}

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/** Looks like a lost connection rather than a rule the server enforced. */
export function isNetworkFailure(error: unknown): boolean {
  if (error instanceof RequestTimeoutError) return true
  const text = error instanceof Error
    ? `${error.name} ${error.message}`
    : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : ''
  return /failed to fetch|network|load failed|timeout|timed out/i.test(text)
}
