import { expect, it } from 'vitest'

import { concat, makeJpeg } from './fixtures'
import { stripMetadata } from './strip-metadata'

it('walks the picture data of a 24 MB JPEG fast (a slow scan would freeze the page)', () => {
  const small = makeJpeg(4, 4, { comment: false })
  const body = new Uint8Array(24 * 1024 * 1024)
  for (let i = 0; i < body.length; i += 1000) body[i] = 0xff // stuffed bytes inside the data
  for (let i = 1; i < body.length; i += 1000) body[i] = 0x00
  const big = concat(small.subarray(0, small.length - 2), body, small.subarray(small.length - 2))
  const start = performance.now()
  const result = stripMetadata(big, 'jpeg')
  expect(result.ok).toBe(true)
  expect(performance.now() - start).toBeLessThan(300) // was about 1400 ms with a per-byte loop
})
