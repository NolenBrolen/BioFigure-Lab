// @vitest-environment jsdom
import '../test/canvas-stub'

import { ActiveSelection, type FabricObject } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { FigureCanvas } from './FigureCanvas'

let figure: FigureCanvas | undefined

afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

function twoBoxes(): { f: FigureCanvas; flipped: FabricObject; other: FabricObject } {
  const element = document.createElement('canvas')
  document.body.append(element)
  const f = (figure = new FigureCanvas(element, { width: 1000, height: 800 }))
  const style = { fill: '#56b4e9', stroke: '#1f2937', strokeWidth: 2 }
  const flipped = f.addShape({ kind: 'rectangle', left: 100, top: 100, width: 80, height: 50, ...style })
  const other = f.addShape({ kind: 'rectangle', left: 400, top: 300, width: 60, height: 60, ...style })
  return { f, flipped, other }
}

const pickBoth = (f: FigureCanvas, objects: FabricObject[]) => f.canvas.setActiveObject(new ActiveSelection(objects, { canvas: f.canvas }))
const round = (matrix: number[]) => matrix.map((n) => Math.round(n * 1e6) / 1e6 + 0)

describe('picking a flipped object together with others (BIO-303)', () => {
  it('saves the figure exactly as before while picked and after letting go', () => {
    const { f, flipped, other } = twoBoxes()
    f.canvas.setActiveObject(flipped)
    f.flip('horizontal')
    f.canvas.discardActiveObject()
    const saved = f.serialize()

    pickBoth(f, [flipped, other])
    expect(f.serialize()).toBe(saved)
    f.canvas.discardActiveObject()
    expect(f.serialize()).toBe(saved)
    expect(flipped).toMatchObject({ flipX: true, flipY: false, angle: 0 })
  })

  it('keeps the flip when the picked objects are turned together, and the object ends up where the turn put it', () => {
    const { f, flipped, other } = twoBoxes()
    flipped.set({ flipX: true, angle: 30 })
    pickBoth(f, [flipped, other])
    const selection = f.canvas.getActiveObject() as ActiveSelection
    selection.rotate(90)
    const looks = round(flipped.calcTransformMatrix())
    f.canvas.discardActiveObject()

    expect(flipped.flipX).toBe(true)
    expect(flipped.flipY).toBe(false)
    expect(flipped.angle).toBeCloseTo(120)
    expect(round(flipped.calcTransformMatrix())).toEqual(looks)
  })
})
