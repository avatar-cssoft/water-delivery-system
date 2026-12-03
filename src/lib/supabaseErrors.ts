/**
 * True when PostgREST or Postgres says the called function does not exist, which
 * happens while the frontend is deployed before its database migration.
 * PGRST202: function not found in the schema cache. 42883: undefined_function.
 */
export function isMissingFunction(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { code } = error as { code?: unknown }
  return code === 'PGRST202' || code === '42883'
}
