const text = (s: string) => new TextEncoder().encode(s)

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const be32 = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])
const le32 = (n: number) => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255])
const be16 = (n: number) => new Uint8Array([(n >>> 8) & 255, n & 255])

export function pngChunk(kind: string, data: Uint8Array): Uint8Array {
  return concat(be32(data.length), text(kind), data, new Uint8Array(4))
}

export const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A PNG with the given size in its header, an optional extra chunk before the data, and bytes after IEND. */
export function makePng(width = 4, height = 4, options: { extra?: Uint8Array[]; after?: Uint8Array } = {}): Uint8Array {
  const ihdr = concat(be32(width), be32(height), new Uint8Array([8, 6, 0, 0, 0]))
  return concat(
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('pHYs', new Uint8Array(9)),
    ...(options.extra ?? []),
    pngChunk('IDAT', new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])),
    pngChunk('IEND', new Uint8Array(0)),
    options.after ?? new Uint8Array(0),
  )
}

export const textChunk = (key: string, value: string) => pngChunk('tEXt', text(`${key}\0${value}`))

function jpegSegment(marker: number, data: Uint8Array): Uint8Array {
  return concat(new Uint8Array([0xff, marker]), be16(data.length + 2), data)
}

/** A big-endian EXIF block with only an orientation tag. */
export function exifWithOrientation(orientation: number): Uint8Array {
  const tiff = concat(
    text('MM'), be16(42), be32(8), // header: big-endian, IFD at offset 8
    be16(1), be16(0x0112), be16(3), be32(1), be16(orientation), be16(0), be32(0), // one entry, no next IFD
  )
  return concat(text('Exif\0\0'), tiff)
}

export const JPEG_SCAN = new Uint8Array([0x12, 0xff, 0x00, 0x34, 0xff, 0xd3, 0x56]) // stuffed 00 and a restart marker inside

/** A JPEG with the given frame size, optional EXIF orientation, a comment, and bytes after the end. */
export function makeJpeg(width = 4, height = 4, options: { orientation?: number; comment?: boolean; after?: Uint8Array } = {}): Uint8Array {
  const frame = concat(new Uint8Array([8]), be16(height), be16(width), new Uint8Array([1, 1, 0x11, 0]))
  return concat(
    new Uint8Array([0xff, 0xd8]),
    jpegSegment(0xe0, text('JFIF\0\x01\x01\0\0\x01\0\x01\0\0')),
    ...(options.orientation ? [jpegSegment(0xe1, exifWithOrientation(options.orientation))] : []),
    ...(options.comment === false ? [] : [jpegSegment(0xfe, text('shot at a secret place'))]),
    jpegSegment(0xc0, frame),
    jpegSegment(0xda, new Uint8Array([1, 1, 0, 0, 63, 0])),
    JPEG_SCAN,
    new Uint8Array([0xff, 0xd9]),
    options.after ?? new Uint8Array(0),
  )
}

/** A lossless-style WebP (VP8X + image chunk, and an EXIF chunk when asked). */
export function makeWebp(width = 4, height = 4, withExif = false): Uint8Array {
  const le24 = (n: number) => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255])
  const chunk = (kind: string, data: Uint8Array) => concat(text(kind), le32(data.length), data, data.length % 2 ? new Uint8Array(1) : new Uint8Array(0))
  const vp8x = chunk('VP8X', concat(new Uint8Array([withExif ? 0x08 : 0, 0, 0, 0]), le24(width - 1), le24(height - 1)))
  const bits = (width - 1) | ((height - 1) << 14)
  const vp8l = chunk('VP8L', concat(new Uint8Array([0x2f]), le32(bits), new Uint8Array([9, 9, 9])))
  const exif = withExif ? chunk('EXIF', text('Exif\0\0secret')) : new Uint8Array(0)
  const body = concat(text('WEBP'), vp8x, vp8l, exif)
  return concat(text('RIFF'), le32(body.length), body)
}

export const asText = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes)
export const bytesOf = text
