import { describe, expect, it } from 'vitest'

import { capSize, maxSide } from './resize'

describe('typed sizes', () => {
  it('allow up to three times the longer side of the page', () => {
    expect(maxSide({ width: 1000, height: 800 })).toBe(3000)
  })

  it('cap each typed side at the limit', () => {
    expect(capSize({ width: 9000, height: 50 }, { width: 100, height: 100 }, false, 3000)).toEqual({ width: 3000, height: 50 })
  })

  it('leave an untyped side out', () => {
    expect(capSize({ width: 200 }, { width: 100, height: 100 }, false, 3000)).toEqual({ width: 200 })
  })

  it('keep the other side within the limit too when proportions are kept', () => {
    expect(capSize({ width: 9000 }, { width: 100, height: 200 }, true, 3000)).toEqual({ width: 1500 })
    expect(capSize({ height: 9000 }, { width: 100, height: 200 }, true, 3000)).toEqual({ height: 3000 })
  })
})
