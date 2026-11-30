import { describe, expect, it, vi } from 'vitest'
import { PROOF_MAX_BYTES, checkProofFile, sniffImage } from './paymentProof'

// CI has no Supabase env vars, so stub the client these modules import.
vi.mock('./supabase', () => ({ supabase: {} }))

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]

const file = (bytes: number[] | string, name: string, type = '') =>
  new File([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], name, { type })

describe('proof of payment checks', () => {
  it.each([
    ['JPEG', JPEG, 'receipt.jpg', 'image/jpeg', 'jpg'],
    ['PNG', PNG, 'receipt.png', 'image/png', 'png'],
    ['WebP', WEBP, 'receipt.webp', 'image/webp', 'webp'],
  ])('accepts a real %s', async (_label, bytes, name, type, extension) => {
    const result = await checkProofFile(file(bytes, name, type))
    expect(result).toMatchObject({ ok: true, extension })
  })

  it('identifies images by their first bytes, not their name', () => {
    expect(sniffImage(new Uint8Array(PNG))).toBe('png')
    expect(sniffImage(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBeNull()
  })

  it('refuses an HTML page renamed to .jpg', async () => {
    const result = await checkProofFile(file('<html><script>alert(1)</script></html>', 'proof.jpg', 'image/jpeg'))
    expect(result.ok).toBe(false)
  })

  it('refuses SVG, even with script inside', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    expect((await checkProofFile(file(svg, 'proof.svg', 'image/svg+xml'))).ok).toBe(false)
    expect((await checkProofFile(file(svg, 'proof.png', 'image/png'))).ok).toBe(false)
  })

  it('refuses web pages by name or type', async () => {
    expect((await checkProofFile(file(JPEG, 'proof.html', 'text/html'))).ok).toBe(false)
  })

  it('refuses files over 5 MB and empty files', async () => {
    const big = new File([new Uint8Array(PROOF_MAX_BYTES + 1)], 'big.jpg', { type: 'image/jpeg' })
    const tooBig = await checkProofFile(big)
    expect(tooBig).toMatchObject({ ok: false })
    expect(tooBig.ok === false && tooBig.error).toContain('5 MB')
    expect((await checkProofFile(file([], 'empty.jpg'))).ok).toBe(false)
  })

  it('refuses a polyglot that only starts like an image in the wrong order', async () => {
    // "RIFF" without the WEBP marker is a different RIFF format (for example a WAV).
    const wav = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45]
    expect((await checkProofFile(file(wav, 'proof.webp', 'image/webp'))).ok).toBe(false)
  })
})
