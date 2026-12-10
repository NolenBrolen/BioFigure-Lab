import { describe, expect, it } from 'vitest'

import { byte, u16be, u32le } from './bytes'

describe('reading numbers out of bytes', () => {
  it('answers 0 past the end, so a cut-off file never gives undefined', () => {
    const bytes = new Uint8Array([1, 2])
    expect(byte(bytes, 5)).toBe(0)
    expect(u16be(bytes, 1)).toBe(0x0200)
    expect(u32le(bytes, 0)).toBe(0x0201)
  })
})
