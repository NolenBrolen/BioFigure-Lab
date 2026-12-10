import { describe, expect, it } from 'vitest'

import { checkFile } from './file-check'
import { bytesOf, concat, makeJpeg, makePng, makeWebp } from './fixtures'

const message = (result: ReturnType<typeof checkFile>) => (result.ok ? '' : result.message)

describe('judging a file by its bytes', () => {
  it('knows PNG, JPEG, WebP and SVG by what is inside, and reads the size from the header', () => {
    expect(checkFile(makePng(30, 20))).toEqual({ ok: true, type: 'png', width: 30, height: 20 })
    expect(checkFile(makeJpeg(50, 40))).toEqual({ ok: true, type: 'jpeg', width: 50, height: 40 })
    expect(checkFile(makeWebp(70, 60))).toEqual({ ok: true, type: 'webp', width: 70, height: 60 })
    expect(checkFile(bytesOf('﻿<?xml version="1.0"?>\n<!-- made by hand -->\n<svg width="1"/>'))).toMatchObject({ ok: true, type: 'svg' })
  })

  it('refuses text, HTML and other files, whatever they are called', () => {
    for (const content of ['hello', '<html><body><svg></svg></body></html>', '<script>alert(1)</script>', 'PK\u0003\u0004zip']) {
      expect(message(checkFile(bytesOf(content)))).toBe("This file isn't a picture. Use PNG, JPEG, WebP or SVG.")
    }
    expect(checkFile(new Uint8Array(0)).ok).toBe(false)
  })

  it('refuses a picture whose header claims too many pixels, without any decoding', () => {
    expect(message(checkFile(makePng(20000, 20000)))).toBe('This picture is too large (20000 × 20000 pixels). The limit is 100 megapixels.')
    expect(checkFile(makePng(16385, 10)).ok).toBe(false) // one side over the limit
    expect(checkFile(makePng(12000, 12000)).ok).toBe(false) // 144 megapixels, each side fine
    expect(checkFile(makeJpeg(30000, 100)).ok).toBe(false)
    expect(checkFile(makeWebp(16000, 16000)).ok).toBe(false)
  })

  it('refuses a file over 25 MB, and a header that is cut off', () => {
    const big = concat(makePng(), new Uint8Array(26 * 1024 * 1024))
    expect(message(checkFile(big))).toBe('This file is 27 MB; the limit is 25 MB.')
    expect(message(checkFile(makePng().subarray(0, 20)))).toBe("This picture couldn't be opened. It may be damaged.")
  })
})
