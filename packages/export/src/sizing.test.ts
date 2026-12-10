import { describe, expect, it } from 'vitest'

import { mmToPixels, pngFits, pngSize, usableDpi } from './sizing'

describe('what a browser can draw', () => {
  it('rules out resolutions too big for the page, and falls back to the highest that fits', () => {
    const huge = { width: 1000, height: 1000 }
    expect([300, 600, 1200].map((dpi) => pngFits(huge, dpi))).toEqual([true, false, false])
    expect(usableDpi(huge, 1200)).toBe(300)
    expect(usableDpi({ width: 174, height: 120 }, 1200)).toBe(1200)
    // A long thin page has few pixels in all, so it fits.
    expect(pngFits({ width: 1000, height: 10 }, 1200)).toBe(true)
  })
})

describe('PNG size from mm and dpi', () => {
  it('turns one inch into exactly the dpi in pixels', () => {
    expect(mmToPixels(25.4, 300)).toBe(300)
    expect(mmToPixels(25.4, 600)).toBe(600)
    expect(mmToPixels(25.4, 1200)).toBe(1200)
  })

  it('sizes journal pages to whole pixels', () => {
    expect(pngSize({ width: 85, height: 60 }, 300)).toEqual({ width: 1004, height: 709 })
    expect(pngSize({ width: 174, height: 120 }, 600)).toEqual({ width: 4110, height: 2835 })
    expect(pngSize({ width: 174, height: 120 }, 1200)).toEqual({ width: 8220, height: 5669 })
  })
})
