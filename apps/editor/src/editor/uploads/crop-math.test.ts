import { describe, expect, it } from 'vitest'

import { centerAfterCrop, resizeCursor, dragHandle, handleAt, moveRect, toPictureDelta, wholePicture, type Placement, type Point, type Rect } from './crop-math'

const BOUNDS = { w: 400, h: 300 }
const MIN = { w: 8, h: 8 }
const BOX: Rect = { x: 100, y: 80, w: 200, h: 100 }

describe('dragging a crop handle', () => {
  it('moves just that edge, and a corner moves its two edges', () => {
    expect(dragHandle(BOX, 'e', { x: 30, y: 99 }, BOUNDS, MIN)).toEqual({ x: 100, y: 80, w: 230, h: 100 })
    expect(dragHandle(BOX, 'nw', { x: 20, y: 10 }, BOUNDS, MIN)).toEqual({ x: 120, y: 90, w: 180, h: 90 })
  })

  it('never goes past the picture’s edges (bug: the box could be dragged outside the picture)', () => {
    expect(dragHandle(BOX, 'w', { x: -500, y: 0 }, BOUNDS, MIN)).toMatchObject({ x: 0, w: 300 })
    expect(dragHandle(BOX, 'se', { x: 900, y: 900 }, BOUNDS, MIN)).toMatchObject({ w: 300, h: 220 })
    expect(dragHandle(BOX, 'n', { x: 0, y: -900 }, BOUNDS, MIN)).toMatchObject({ y: 0, h: 180 })
  })

  it('never gets smaller than the minimum, whichever way the handle is pushed', () => {
    expect(dragHandle(BOX, 'e', { x: -900, y: 0 }, BOUNDS, MIN)).toMatchObject({ x: 100, w: 8 })
    expect(dragHandle(BOX, 'w', { x: 900, y: 0 }, BOUNDS, MIN)).toMatchObject({ x: 292, w: 8 })
    expect(dragHandle(BOX, 's', { x: 0, y: -900 }, BOUNDS, MIN)).toMatchObject({ y: 80, h: 8 })
  })

  it('keeps the box’s shape on a corner with Shift, growing from the opposite corner', () => {
    const grown = dragHandle(BOX, 'se', { x: 40, y: 0 }, BOUNDS, MIN, true)
    expect(grown.x).toBe(100)
    expect(grown.y).toBe(80)
    expect(grown.w / grown.h).toBeCloseTo(2)
    expect(grown.w).toBeCloseTo(240)
    const shrunk = dragHandle(BOX, 'nw', { x: 60, y: 0 }, BOUNDS, MIN, true)
    expect(shrunk.w / shrunk.h).toBeCloseTo(2)
    expect(shrunk.x + shrunk.w).toBeCloseTo(300)
    expect(shrunk.y + shrunk.h).toBeCloseTo(180)
  })

  it('keeps the shape at the picture’s edge too: it stops growing instead of leaving', () => {
    const grown = dragHandle(BOX, 'se', { x: 900, y: 900 }, BOUNDS, MIN, true)
    expect(grown.w / grown.h).toBeCloseTo(2)
    expect(grown.x + grown.w).toBeLessThanOrEqual(400 + 1e-9)
    expect(grown.y + grown.h).toBeLessThanOrEqual(300 + 1e-9)
    expect(grown.w).toBeCloseTo(300)
  })

  it('ignores Shift on an edge handle', () => {
    expect(dragHandle(BOX, 'e', { x: 30, y: 0 }, BOUNDS, MIN, true)).toEqual({ x: 100, y: 80, w: 230, h: 100 })
  })
})

describe('moving the crop box', () => {
  it('moves it, and stops at the picture’s edges without changing its size', () => {
    expect(moveRect(BOX, { x: 10, y: -5 }, BOUNDS)).toEqual({ x: 110, y: 75, w: 200, h: 100 })
    expect(moveRect(BOX, { x: 900, y: 900 }, BOUNDS)).toEqual({ x: 200, y: 200, w: 200, h: 100 })
    expect(moveRect(BOX, { x: -900, y: -900 }, BOUNDS)).toEqual({ x: 0, y: 0, w: 200, h: 100 })
  })
})

describe('what a point on the picture is', () => {
  const tol = { x: 5, y: 5 }
  it('finds corners before edges, edges along their whole side, then the inside', () => {
    expect(handleAt({ x: 102, y: 83 }, BOX, tol)).toBe('nw')
    expect(handleAt({ x: 298, y: 178 }, BOX, tol)).toBe('se')
    expect(handleAt({ x: 150, y: 79 }, BOX, tol)).toBe('n')
    expect(handleAt({ x: 301, y: 120 }, BOX, tol)).toBe('e')
    expect(handleAt({ x: 200, y: 130 }, BOX, tol)).toBe('move')
    expect(handleAt({ x: 10, y: 10 }, BOX, tol)).toBeUndefined()
  })
})

// Where a picture pixel lands on the page, with the picture showing `shown`.
function onPage(placement: Placement, shown: Rect, pixel: Point): Point {
  const local = { x: (pixel.x - (shown.x + shown.w / 2)) * placement.scaleX * (placement.flipX ? -1 : 1), y: (pixel.y - (shown.y + shown.h / 2)) * placement.scaleY * (placement.flipY ? -1 : 1) }
  const r = (placement.angle * Math.PI) / 180
  return { x: placement.center.x + local.x * Math.cos(r) - local.y * Math.sin(r), y: placement.center.y + local.x * Math.sin(r) + local.y * Math.cos(r) }
}

describe('applying a crop keeps what is left where it was on the page', () => {
  const full = wholePicture(BOUNDS)
  const cases: [string, Placement][] = [
    ['a plain picture', { center: { x: 500, y: 300 }, angle: 0, scaleX: 0.5, scaleY: 0.5, flipX: false, flipY: false }],
    ['a turned picture', { center: { x: 500, y: 300 }, angle: 30, scaleX: 0.5, scaleY: 0.4, flipX: false, flipY: false }],
    ['a flipped picture', { center: { x: 500, y: 300 }, angle: 0, scaleX: 0.5, scaleY: 0.5, flipX: true, flipY: false }],
    ['a turned and flipped picture', { center: { x: 500, y: 300 }, angle: -75, scaleX: 0.6, scaleY: 0.3, flipX: true, flipY: true }],
  ]
  it.each(cases)('%s', (_name, placement) => {
    const moved = { ...placement, center: centerAfterCrop(placement, full, BOX) }
    for (const pixel of [{ x: 100, y: 80 }, { x: 300, y: 180 }, { x: 175, y: 120 }]) {
      const before = onPage(placement, full, pixel)
      const after = onPage(moved, BOX, pixel)
      expect(after.x).toBeCloseTo(before.x, 6)
      expect(after.y).toBeCloseTo(before.y, 6)
    }
  })

  it('goes back the same way for Reset crop, so the whole picture grows round the kept part', () => {
    const placement = cases[3]![1]
    const cropped = { ...placement, center: centerAfterCrop(placement, full, BOX) }
    const reset = centerAfterCrop(cropped, BOX, full)
    expect(reset.x).toBeCloseTo(placement.center.x, 6)
    expect(reset.y).toBeCloseTo(placement.center.y, 6)
  })
})

describe('a mouse movement on the page read in picture pixels', () => {
  it('undoes the turn, the scale and the flips', () => {
    const placement: Placement = { center: { x: 0, y: 0 }, angle: 90, scaleX: 0.5, scaleY: 0.5, flipX: true, flipY: false }
    // Turned a quarter clockwise: a page movement down is along the picture's x; the flip reverses it, the scale doubles it.
    const delta = toPictureDelta({ x: 0, y: 10 }, placement)
    expect(delta.x).toBeCloseTo(-20)
    expect(delta.y).toBeCloseTo(0)
  })
})

describe('the cursor on a handle', () => {
  it('is the two-headed arrow along the drag direction', () => {
    expect(resizeCursor('e', 0, false, false)).toBe('ew-resize')
    expect(resizeCursor('n', 0, false, false)).toBe('ns-resize')
    expect(resizeCursor('nw', 0, false, false)).toBe('nwse-resize')
    expect(resizeCursor('se', 0, false, false)).toBe('nwse-resize')
    expect(resizeCursor('ne', 0, false, false)).toBe('nesw-resize')
    expect(resizeCursor('sw', 0, false, false)).toBe('nesw-resize')
  })

  it('follows the turn, snapped to 45 degrees', () => {
    expect(resizeCursor('e', 90, false, false)).toBe('ns-resize')
    expect(resizeCursor('e', 45, false, false)).toBe('nwse-resize')
    expect(resizeCursor('e', 20, false, false)).toBe('ew-resize')
    expect(resizeCursor('nw', 45, false, false)).toBe('ns-resize')
  })

  it('follows the flips', () => {
    expect(resizeCursor('ne', 0, true, false)).toBe('nwse-resize')
    expect(resizeCursor('se', 0, false, true)).toBe('nesw-resize')
    expect(resizeCursor('e', 0, true, true)).toBe('ew-resize')
  })
})
