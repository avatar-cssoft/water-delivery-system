import { describe, expect, it } from 'vitest'
import { isMissingFunction } from './supabaseErrors'

describe('isMissingFunction', () => {
  it('recognises the PostgREST and Postgres missing-function codes', () => {
    expect(isMissingFunction({ code: 'PGRST202', message: 'not found' })).toBe(true)
    expect(isMissingFunction({ code: '42883' })).toBe(true)
  })

  it('ignores other errors and non-errors', () => {
    expect(isMissingFunction({ code: '42501' })).toBe(false)
    expect(isMissingFunction({ code: '22023', message: 'A delivered order cannot be removed.' })).toBe(false)
    expect(isMissingFunction(new Error('boom'))).toBe(false)
    expect(isMissingFunction(null)).toBe(false)
    expect(isMissingFunction(undefined)).toBe(false)
    expect(isMissingFunction('PGRST202')).toBe(false)
  })
})
