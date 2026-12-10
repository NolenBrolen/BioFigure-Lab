import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { checkFile, looksLikeSvg, MAX_PIXELS, MAX_SIDE, sniffRaster } from './file-check'
import { asText, exifWithOrientation, makeJpeg, makePng, makeWebp, pngChunk, textChunk } from './fixtures'
import { FUZZ } from './fuzz-settings'
import { stripMetadata } from './strip-metadata'

type Made = { bytes: Uint8Array; type: 'png' | 'jpeg' | 'webp'; orientation: number }

const side = fc.oneof(fc.integer({ min: 1, max: 64 }), fc.integer({ min: 0, max: 20_000 }))
const tail = fc.oneof(fc.constant(new Uint8Array(0)), fc.uint8Array({ maxLength: 16 }))

const png: fc.Arbitrary<Made> = fc
  .record({ width: side, height: side, text: fc.boolean(), exif: fc.boolean(), after: tail })
  .map(({ width, height, text, exif, after }) => ({
    bytes: makePng(width, height, { extra: [...(text ? [textChunk('Comment', 'a secret place')] : []), ...(exif ? [pngChunk('eXIf', exifWithOrientation(6))] : [])], after }),
    type: 'png',
    orientation: 1,
  }))

const jpeg: fc.Arbitrary<Made> = fc
  .record({ width: side, height: side, orientation: fc.integer({ min: 0, max: 9 }), comment: fc.boolean(), after: tail })
  .map(({ width, height, orientation, comment, after }) => ({
    bytes: makeJpeg(width, height, { ...(orientation > 0 && { orientation }), comment, after }),
    type: 'jpeg',
    orientation: orientation >= 2 && orientation <= 8 ? orientation : 1,
  }))

const webp: fc.Arbitrary<Made> = fc
  .record({ width: fc.integer({ min: 1, max: 16_384 }), height: fc.integer({ min: 1, max: 16_384 }), exif: fc.boolean() })
  .map(({ width, height, exif }) => ({ bytes: makeWebp(width, height, exif), type: 'webp', orientation: 1 }))

const picture = fc.oneof(png, jpeg, webp)

const edit = fc.oneof(
  fc.record({ kind: fc.constant('flip' as const), at: fc.nat(), value: fc.integer({ min: 0, max: 255 }) }),
  fc.record({ kind: fc.constant('cut' as const), at: fc.nat() }),
  fc.record({ kind: fc.constant('insert' as const), at: fc.nat(), bytes: fc.uint8Array({ minLength: 1, maxLength: 8 }) }),
)
type Edit = typeof edit extends fc.Arbitrary<infer T> ? T : never

function applyEdit(bytes: Uint8Array, change: Edit): Uint8Array {
  const at = bytes.length === 0 ? 0 : change.at % bytes.length
  if (change.kind === 'cut') return bytes.slice(0, at)
  if (change.kind === 'flip') {
    const out = bytes.slice()
    if (out.length > 0) out[at] = change.value
    return out
  }
  const out = new Uint8Array(bytes.length + change.bytes.length)
  out.set(bytes.subarray(0, at))
  out.set(change.bytes, at)
  out.set(bytes.subarray(at), at + change.bytes.length)
  return out
}

const damagedPicture = fc.tuple(picture, fc.array(edit, { minLength: 1, maxLength: 4 })).map(([made, edits]) => edits.reduce(applyEdit, made.bytes))

const anyFile = fc.oneof(
  { arbitrary: fc.uint8Array({ maxLength: 256 }), weight: 1 },
  { arbitrary: picture.map((made) => made.bytes), weight: 1 },
  { arbitrary: damagedPicture, weight: 4 },
)

describe('picture intake with random and damaged files', () => {
  it('answers every file, and accepts only pictures of an allowed size', () => {
    fc.assert(
      fc.property(anyFile, (bytes) => {
        const result = checkFile(bytes)
        if (!result.ok) {
          expect(result.message).not.toBe('')
          return
        }
        if (result.type === 'svg') {
          expect(looksLikeSvg(new TextDecoder().decode(bytes))).toBe(true)
          return
        }
        expect(sniffRaster(bytes)).toBe(result.type)
        const { width = 0, height = 0 } = result
        expect(Number.isInteger(width) && width >= 1 && width <= MAX_SIDE).toBe(true)
        expect(Number.isInteger(height) && height >= 1 && height <= MAX_SIDE).toBe(true)
        expect(width * height).toBeLessThanOrEqual(MAX_PIXELS)
      }),
      FUZZ,
    )
  })

  it('removing metadata from an accepted picture leaves the same picture, and doing it again changes nothing', () => {
    fc.assert(
      fc.property(anyFile, (bytes) => {
        const checked = checkFile(bytes)
        if (!checked.ok || checked.type === 'svg') return
        const stripped = stripMetadata(bytes, checked.type)
        if (!stripped.ok) return
        expect(stripped.bytes.length).toBeLessThanOrEqual(bytes.length)
        const again = checkFile(stripped.bytes)
        if (!again.ok) return
        expect(again).toEqual(checked)
        const twice = stripMetadata(stripped.bytes, checked.type)
        expect(twice.ok && Array.from(twice.bytes)).toEqual(Array.from(stripped.bytes))
        if (stripped.orientation !== undefined) expect(stripped.orientation >= 2 && stripped.orientation <= 8).toBe(true)
      }),
      FUZZ,
    )
  })

  it('takes the text notes and EXIF out of every whole picture, keeping the EXIF orientation', () => {
    fc.assert(
      fc.property(picture, (made) => {
        const checked = checkFile(made.bytes)
        if (!checked.ok) return
        const stripped = stripMetadata(made.bytes, made.type)
        expect(stripped.ok).toBe(true)
        if (!stripped.ok) return
        const text = asText(stripped.bytes)
        expect(text).not.toContain('secret')
        expect(text).not.toContain('Exif\0\0')
        expect(stripped.orientation ?? 1).toBe(made.orientation)
      }),
      FUZZ,
    )
  })
})
