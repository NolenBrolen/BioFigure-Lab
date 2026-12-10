import { describe, expect, it } from 'vitest'

import { dotSpot, overlap, placeTip, type Rect } from './tip-place'

const viewport = { width: 1200, height: 800 }
const size = { width: 232, height: 56 }
const boxOf = (place: { left: number; top: number; height?: number }): Rect => ({ left: place.left, top: place.top, right: place.left + size.width, bottom: place.top + (place.height ?? size.height) })

describe('tip placement', () => {
  it('opens on the side the dot is on when there is room and nothing is in the way', () => {
    const button = { left: 100, top: 100, right: 180, bottom: 130 }
    expect(placeTip(button, size, viewport, [], 'right').side).toBe('right')
  })

  it('never covers the button that was pressed, even near the edge of the screen', () => {
    const button = { left: 960, top: 200, right: 1190, bottom: 232 }
    const place = placeTip(button, size, viewport, [], 'right')
    expect(overlap(boxOf(place), button)).toBe(0)
    expect(place.left).toBeGreaterThanOrEqual(8)
  })

  it('moves to another side to keep clear of other buttons', () => {
    const button = { left: 400, top: 300, right: 480, bottom: 330 }
    const neighbor = { left: 490, top: 290, right: 760, bottom: 340 }
    const place = placeTip(button, size, viewport, [neighbor], 'right')
    expect(place.side).toBe('left')
    expect(overlap(boxOf(place), neighbor)).toBe(0)
  })

  it('slides along its side to get past a button, while still pointing at its own button', () => {
    const row = { left: 70, top: 150, right: 420, bottom: 206 }
    const toolbar = { left: 450, top: 185, right: 700, bottom: 255 }
    const above = { left: 70, top: 100, right: 420, bottom: 145 }
    const below = { left: 70, top: 210, right: 420, bottom: 255 }
    const place = placeTip(row, { width: 232, height: 70 }, viewport, [toolbar, above, below], 'right')
    expect(place.side).toBe('right')
    expect(overlap(boxOf({ left: place.left, top: place.top, height: 70 }), toolbar)).toBe(0)
    expect(place.top + place.arrow).toBeGreaterThanOrEqual(row.top)
    expect(place.top + place.arrow).toBeLessThanOrEqual(row.bottom)
  })

  it('goes above its button when a window opened beside it and buttons sit on the other side', () => {
    const more = { left: 337, top: 89, right: 413, bottom: 165 }
    const window = { left: 419, top: 89, right: 728, bottom: 497 }
    const tiles = [
      { left: 75, top: 89, right: 151, bottom: 165 },
      { left: 162, top: 89, right: 238, bottom: 165 },
      { left: 249, top: 89, right: 325, bottom: 165 },
    ]
    const place = placeTip(more, { width: 280, height: 70 }, { width: 1600, height: 900 }, [window, ...tiles], 'right', { across: [22, -22], along: [22, 22] })
    expect(place.side).toBe('above')
  })

  it('puts the dot on the corner that faces where the tip will open', () => {
    expect(dotSpot({ left: 100, top: 100, right: 180, bottom: 130 }, 232, viewport)).toEqual({ side: 'right', x: 175, y: 105 })
    expect(dotSpot({ left: 960, top: 200, right: 1190, bottom: 232 }, 232, viewport)).toEqual({ side: 'left', x: 965, y: 205 })
  })
})
