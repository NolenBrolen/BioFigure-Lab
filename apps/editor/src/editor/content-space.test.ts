// @vitest-environment jsdom
import '../test/canvas-stub'

import { describe, expect, it } from 'vitest'

import { SMALLEST_SPACE, bakeContentScale, buildContentSpace, contentBox, contentSize, setContentBox, sizeContentInSelection } from './content-space'

describe('content space', () => {
  it('is never smaller than room for its picture', () => {
    const space = buildContentSpace({ x: 0, y: 0 }, { width: 5, height: 5 })
    expect(contentSize(space)).toEqual({ width: SMALLEST_SPACE, height: SMALLEST_SPACE })
    setContentBox(space, { x: 0, y: 0, width: 10, height: 10 })
    expect(contentSize(space)).toEqual({ width: SMALLEST_SPACE, height: SMALLEST_SPACE })
  })

  it('takes a resize stretch into its size and goes back to scale 1, the opposite side staying put', () => {
    const space = buildContentSpace({ x: 100, y: 100 }, { width: 200, height: 100 })
    space.set({ scaleX: 2, scaleY: 1.5 })
    const pinned = space.getPointByOrigin('left', 'top')
    bakeContentScale(space, 'left', 'top')
    const { width, height } = contentSize(space)
    expect(width).toBeCloseTo(400, -1)
    expect(height).toBeCloseTo(150, -1)
    expect(space.scaleX).toBe(1)
    expect(space.scaleY).toBe(1)
    expect(contentBox(space)).toMatchObject({ width, height })
    expect(space.getPointByOrigin('left', 'top').x).toBeCloseTo(pinned.x, 3)
    expect(space.getPointByOrigin('left', 'top').y).toBeCloseTo(pinned.y, 3)
  })

  it('undoes a selection stretch on itself, so its dashes never stretch', () => {
    const space = buildContentSpace({ x: 0, y: 0 }, { width: 200, height: 100 })
    sizeContentInSelection(space, { width: 400, height: 100 }, { x: 2, y: 1 })
    expect(contentSize(space)).toEqual({ width: 400, height: 100 })
    expect(space.scaleX).toBe(0.5)
    expect(space.scaleY).toBe(1)
  })

  it('is never turned', () => {
    const space = buildContentSpace({ x: 0, y: 0 }, { width: 200, height: 100 })
    expect(space.lockRotation).toBe(true)
  })
})
