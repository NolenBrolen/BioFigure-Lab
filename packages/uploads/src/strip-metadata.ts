import { DAMAGED } from './file-check'
import { ascii, byte, u16be, u16le, u32be, u32le } from './bytes'
import type { Refusal, UploadType } from './types'

export type Stripped = {
  ok: true
  bytes: Uint8Array
  /** JPEG only: the EXIF orientation when it isn't 1 (the photo must be turned when it's re-encoded). */
  orientation?: number
}

const damaged: Refusal = DAMAGED


function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'])

function stripPng(b: Uint8Array): Stripped | Refusal {
  const parts: Uint8Array[] = [b.subarray(0, 8)]
  let i = 8
  while (i + 12 <= b.length) {
    const length = u32be(b, i)
    const end = i + 12 + length
    if (end > b.length) return damaged
    const kind = ascii(b, i + 4, 4)
    if (!PNG_DROP.has(kind)) parts.push(b.subarray(i, end))
    i = end
    if (kind === 'IEND') return { ok: true, bytes: join(parts) }
  }
  return damaged
}

function exifOrientation(data: Uint8Array): number {
  if (data.length < 14 || ascii(data, 0, 6) !== 'Exif\0\0') return 1
  const little = ascii(data, 6, 2) === 'II'
  const u16 = (i: number) => (little ? u16le(data, i) : u16be(data, i))
  const u32 = (i: number) => (little ? u32le(data, i) : u32be(data, i))
  const ifd = 6 + u32(10)
  if (ifd + 2 > data.length) return 1
  const count = u16(ifd)
  for (let n = 0; n < count; n++) {
    const entry = ifd + 2 + n * 12
    if (entry + 12 > data.length) break
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8)
      return value >= 1 && value <= 8 ? value : 1
    }
  }
  return 1
}

function stripJpeg(b: Uint8Array): Stripped | Refusal {
  const parts: Uint8Array[] = [b.subarray(0, 2)]
  let orientation = 1
  let i = 2
  while (i + 2 <= b.length) {
    if (byte(b, i) !== 0xff) return damaged
    const marker = byte(b, i + 1)
    if (marker === 0xff) {
      i++ // fill byte
      continue
    }
    if (marker === 0xd9) {
      parts.push(b.subarray(i, i + 2))
      return { ok: true, bytes: join(parts), ...(orientation !== 1 && { orientation }) }
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      parts.push(b.subarray(i, i + 2))
      i += 2
      continue
    }
    if (i + 4 > b.length) return damaged
    const end = i + 2 + u16be(b, i + 2)
    if (end > b.length) return damaged
    // APP1 (EXIF, XMP), APP12, APP13 (IPTC) and comments go. APP0, APP2 (color profile) and APP14 stay.
    const drop = marker === 0xe1 || marker === 0xec || marker === 0xed || marker === 0xfe
    if (marker === 0xe1 && orientation === 1) orientation = exifOrientation(b.subarray(i + 4, end))
    if (!drop) parts.push(b.subarray(i, end))
    i = end
    if (marker === 0xda) {
      // Picture data follows until the next real marker (not a stuffed 00 or a restart marker).
      let j = i
      for (;;) {
        j = b.indexOf(0xff, j)
        if (j < 0 || j + 1 >= b.length) return damaged
        const next = b[j + 1] ?? 0
        if (next !== 0x00 && !(next >= 0xd0 && next <= 0xd7)) break
        j += 2
      }
      parts.push(b.subarray(i, j))
      i = j
    }
  }
  return damaged
}

function stripWebp(b: Uint8Array): Stripped | Refusal {
  const total = u32le(b, 4) + 8
  if (total > b.length || total < 12) return damaged
  const chunks: Uint8Array[] = []
  let i = 12
  while (i + 8 <= total) {
    const length = u32le(b, i + 4)
    const end = i + 8 + length + (length & 1)
    if (end > total) return damaged
    const kind = ascii(b, i, 4)
    if (kind !== 'EXIF' && kind !== 'XMP ') {
      const chunk = b.slice(i, end)
      if (kind === 'VP8X' && chunk.length >= 9) chunk[8] = byte(chunk, 8) & ~0x0c // clear the EXIF and XMP flags
      chunks.push(chunk)
    }
    i = end
  }
  const body = join(chunks)
  const head = new Uint8Array(12)
  head.set(b.subarray(0, 12))
  new DataView(head.buffer).setUint32(4, 4 + body.length, true)
  return { ok: true, bytes: join([head, body]) }
}

export function stripMetadata(bytes: Uint8Array, type: Exclude<UploadType, 'svg'>): Stripped | Refusal {
  return type === 'png' ? stripPng(bytes) : type === 'jpeg' ? stripJpeg(bytes) : stripWebp(bytes)
}
