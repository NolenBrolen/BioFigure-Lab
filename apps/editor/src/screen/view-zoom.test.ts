import { describe, expect, it } from 'vitest'

import { MAX_ZOOM, MIN_ZOOM } from '../editor/units'
import { scrollToKeepPoint, wheelZoom } from './view-zoom'

describe('wheel zoom', () => {
  it('zooms in for an upward wheel and out for a downward one, in proportion, within the limits', () => {
    expect(wheelZoom(1, -10)).toBeGreaterThan(1)
    expect(wheelZoom(1, 10)).toBeLessThan(1)
    expect(wheelZoom(1, -10) - 1).toBeLessThan(wheelZoom(1, -20) - 1)
    expect(wheelZoom(MAX_ZOOM, -100)).toBe(MAX_ZOOM)
    expect(wheelZoom(MIN_ZOOM, 100)).toBe(MIN_ZOOM)
  })

  it('keeps the page point under the pointer where it was', () => {
    // The page's corner was at (100, 50), the pointer at (400, 250): page point (300, 200) at zoom 1.
    const move = scrollToKeepPoint({ left: 400, top: 250 }, { left: 100, top: 50 }, { left: 100, top: 50 }, 1, 2)
    // Unscrolled, the point would now be at (700, 450); scrolling by (300, 200) brings it back under the pointer.
    expect(move).toEqual({ x: 300, y: 200 })
  })
})
