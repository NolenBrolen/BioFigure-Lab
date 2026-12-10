import { describe, expect, it } from 'vitest'

import { asText, bytesOf, JPEG_SCAN, makeJpeg, makePng, makeWebp, textChunk } from './fixtures'
import { stripMetadata } from './strip-metadata'

function stripped(bytes: Uint8Array, type: 'png' | 'jpeg' | 'webp') {
  const result = stripMetadata(bytes, type)
  if (!result.ok) throw new Error(result.message)
  return result
}

describe('removing metadata without touching the picture', () => {
  it('drops PNG text notes and keeps everything else byte for byte', () => {
    const clean = makePng(4, 4)
    const dirty = makePng(4, 4, { extra: [textChunk('Comment', 'taken at home'), textChunk('GPS', '12.3,45.6')] })
    expect(asText(dirty)).toContain('taken at home')
    const result = stripped(dirty, 'png')
    expect(asText(result.bytes)).not.toContain('taken at home')
    expect(result.bytes).toEqual(clean) // the pHYs (dpi) and picture chunks are the same bytes
  })

  it('cuts off anything after the end of a PNG, so it can not also be a web page', () => {
    const polyglot = makePng(4, 4, { after: bytesOf('<html><script>alert(1)</script></html>') })
    const result = stripped(polyglot, 'png')
    expect(asText(result.bytes)).not.toContain('script')
    expect(result.bytes).toEqual(makePng(4, 4))
  })

  it('drops JPEG EXIF and comments, keeps the picture data, and reports a turned photo', () => {
    const result = stripped(makeJpeg(4, 4, { orientation: 6, after: bytesOf('<html>tail</html>') }), 'jpeg')
    expect(result.orientation).toBe(6)
    expect(asText(result.bytes)).not.toMatch(/Exif|secret|tail/)
    expect(result.bytes).toEqual(makeJpeg(4, 4, { comment: false })) // JFIF header, frame and scan data (with its 00 and restart bytes) unchanged
    expect(asText(result.bytes)).toContain(asText(JPEG_SCAN))
    expect(stripped(makeJpeg(4, 4), 'jpeg').orientation).toBeUndefined()
  })

  it('drops WebP EXIF, clears its flag and keeps the RIFF size right', () => {
    const result = stripped(makeWebp(5, 6, true), 'webp')
    expect(asText(result.bytes)).not.toContain('secret')
    expect(result.bytes).toEqual(makeWebp(5, 6, false))
  })

  it('refuses pictures that are cut off in the middle', () => {
    expect(stripMetadata(makePng().subarray(0, 40), 'png').ok).toBe(false)
    expect(stripMetadata(makeJpeg().subarray(0, 30), 'jpeg').ok).toBe(false)
    expect(stripMetadata(makeWebp().subarray(0, 30), 'webp').ok).toBe(false)
  })
})
