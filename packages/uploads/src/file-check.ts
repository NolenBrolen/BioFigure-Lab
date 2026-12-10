import { ascii, byte, u16be, u16le, u24le, u32be, u32le } from './bytes'
import { refusal, type Refusal, type UploadType } from './types'

export const MAX_BYTES = 25 * 1024 * 1024
export const MAX_PIXELS = 100_000_000
export const MAX_SIDE = 16384

export type FileCheck = { ok: true; type: UploadType; width?: number; height?: number } | Refusal

export const NOT_A_PICTURE: Refusal = refusal('notPicture')
export const DAMAGED: Refusal = refusal('damaged')

export function sizeRefusal(bytes: number): Refusal | undefined {
  if (bytes <= MAX_BYTES) return undefined
  return refusal('fileTooBig', { mb: Math.ceil(bytes / (1024 * 1024)) })
}



/** The picture type the first bytes announce, or undefined. SVG is judged separately (it is text). */
export function sniffRaster(bytes: Uint8Array): Exclude<UploadType, 'svg'> | undefined {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length >= 8 && png.every((v, i) => bytes[i] === v)) return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp'
  return undefined
}

/**
 * True when the text is an SVG file: after an optional BOM, spaces, an `<?xml ?>` line, comments and a
 * `<!DOCTYPE>` line, the root element is `<svg`. (A DOCTYPE is refused later, with its own message.)
 */
export function looksLikeSvg(text: string): boolean {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  for (;;) {
    while (i < text.length && /\s/.test(text.charAt(i))) i++
    if (text.startsWith('<?', i)) {
      const end = text.indexOf('?>', i)
      if (end < 0) return false
      i = end + 2
    } else if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i)
      if (end < 0) return false
      i = end + 3
    } else if (/^<!doctype/i.test(text.slice(i, i + 9))) {
      const end = text.indexOf('>', i)
      if (end < 0) return false
      i = end + 1
    } else {
      break
    }
  }
  return /^<svg[\s>/]/.test(text.slice(i, i + 5))
}

function pngSize(b: Uint8Array): { width: number; height: number } | undefined {
  if (b.length < 24 || ascii(b, 12, 4) !== 'IHDR') return undefined
  return { width: u32be(b, 16), height: u32be(b, 20) }
}

function jpegSize(b: Uint8Array): { width: number; height: number } | undefined {
  let i = 2
  while (i + 4 <= b.length) {
    if (byte(b, i) !== 0xff) return undefined
    while (byte(b, i + 1) === 0xff) i++
    const marker = byte(b, i + 1)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda) return undefined // end or scan data before any frame header
    const length = u16be(b, i + 2)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (i + 9 > b.length) return undefined
      return { height: u16be(b, i + 5), width: u16be(b, i + 7) }
    }
    i += 2 + length
  }
  return undefined
}

function webpSize(b: Uint8Array): { width: number; height: number } | undefined {
  // The first chunk of a WebP says its size: VP8X (extended), VP8L (lossless) or VP8 (lossy).
  if (b.length < 30) return undefined
  const kind = ascii(b, 12, 4)
  if (kind === 'VP8X') return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 }
  if (kind === 'VP8L') {
    if (b[20] !== 0x2f) return undefined
    const bits = u32le(b, 21)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (kind === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return undefined
    return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff }
  }
  return undefined
}

/** Check a file's bytes: size, what it is, and (for pictures made of pixels) how big, before any decoding. */
export function checkFile(bytes: Uint8Array): FileCheck {
  const tooBig = sizeRefusal(bytes.length)
  if (tooBig) return tooBig
  const type = sniffRaster(bytes)
  if (!type) {
    if (looksLikeSvg(new TextDecoder().decode(bytes.subarray(0, 65536)))) return { ok: true, type: 'svg' }
    return NOT_A_PICTURE
  }
  const size = type === 'png' ? pngSize(bytes) : type === 'jpeg' ? jpegSize(bytes) : webpSize(bytes)
  if (!size || size.width < 1 || size.height < 1) return DAMAGED
  if (size.width > MAX_SIDE || size.height > MAX_SIDE || size.width * size.height > MAX_PIXELS) {
    return refusal('tooLarge', { width: size.width, height: size.height })
  }
  return { ok: true, type, ...size }
}
