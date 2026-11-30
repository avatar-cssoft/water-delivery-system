import { supabase } from './supabase'
import { withTimeout } from './network'

export const PROOF_BUCKET = 'payment-proofs'
export const PROOF_MAX_BYTES = 5 * 1024 * 1024

/** The customer's file was refused; the message says why in plain words. */
export class ProofRejected extends Error {}

export type ProofExtension = 'jpg' | 'png' | 'webp'
export type ProofCheck =
  | { ok: true; extension: ProofExtension; contentType: string }
  | { ok: false; error: string }

const CONTENT_TYPES: Record<ProofExtension, string> = {
  jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
}

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((value, index) => bytes[offset + index] === value)

/** Which image type the first bytes say this is, whatever the file is called. */
export function sniffImage(bytes: Uint8Array): ProofExtension | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpg'
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  // WebP is "RIFF", four size bytes, then "WEBP".
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp'
  return null
}

async function headBytes(file: Blob): Promise<Uint8Array> {
  const head = file.slice(0, 16)
  if (typeof head.arrayBuffer === 'function') return new Uint8Array(await head.arrayBuffer())
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(head)
  })
}

/**
 * Accepts only a real JPEG, PNG or WebP of at most 5 MB. The bytes are checked, not just the
 * name or the type the browser reports, and SVG and HTML are refused outright because
 * they can carry script.
 */
export async function checkProofFile(file: File): Promise<ProofCheck> {
  const name = file.name.toLowerCase()
  if (/\.(svg|svgz|html?|xhtml|xml|js|php)$/.test(name) || /svg|html|xml|javascript/.test(file.type)) {
    return { ok: false, error: 'Choose a photo or screenshot (JPEG, PNG or WebP). SVG and web pages aren’t accepted.' }
  }
  if (file.size === 0) return { ok: false, error: 'That file is empty. Choose a photo or screenshot.' }
  if (file.size > PROOF_MAX_BYTES) return { ok: false, error: 'That file is larger than 5 MB. Choose a smaller photo.' }

  let extension: ProofExtension | null
  try {
    extension = sniffImage(await headBytes(file))
  } catch {
    return { ok: false, error: 'We couldn’t read that file. Choose another photo.' }
  }
  if (!extension) {
    return { ok: false, error: 'That doesn’t look like a JPEG, PNG or WebP image. Choose a photo or screenshot.' }
  }
  return { ok: true, extension, contentType: CONTENT_TYPES[extension] }
}

/**
 * Re-draws the image so location and camera metadata (EXIF) don't travel with it. If the
 * browser can't, the original goes up unchanged.
 */
export async function stripImageMetadata(file: File, check: Extract<ProofCheck, { ok: true }>): Promise<Blob> {
  if (check.extension === 'png' || typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(bitmap, 0, 0)
    bitmap.close?.()
    const clean = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, check.contentType, 0.92))
    return clean && clean.size > 0 && clean.size <= PROOF_MAX_BYTES ? clean : file
  } catch {
    return file
  }
}

/** Uploads to `user_id/order_id/uuid.ext` in the private bucket and returns that path. */
export async function uploadPaymentProof(userId: string, orderId: number, file: File): Promise<string> {
  const check = await checkProofFile(file)
  if (!check.ok) throw new ProofRejected(check.error)
  const body = await stripImageMetadata(file, check)
  const path = `${userId}/${orderId}/${crypto.randomUUID()}.${check.extension}`
  const { error } = await withTimeout(
    supabase.storage.from(PROOF_BUCKET).upload(path, body, { contentType: check.contentType, upsert: false }),
    60_000,
  )
  if (error) throw error
  return path
}

/** A short-lived link staff use to view a proof; there are no public URLs. */
export async function signedProofUrl(path: string, seconds = 120): Promise<string | null> {
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, seconds)
  return error ? null : data?.signedUrl ?? null
}
