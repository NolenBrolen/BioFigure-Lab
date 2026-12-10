// @vitest-environment jsdom
/* Align and Distribute leave a block's steps in their slots (BIO-201). */
import '../test/canvas-stub'

import { ActiveSelection, type FabricObject } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { figureGrid, sequenceOfSpaces } from './blocks'
import { FigureCanvas, idOf } from './FigureCanvas'
import { panelIdOf } from './panel-block'

let figure: FigureCanvas | undefined

afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 1000, height: 800 })
  return figure
}

const select = (f: FigureCanvas, objects: FabricObject[]) => {
  f.canvas.discardActiveObject()
  f.canvas.setActiveObject(objects.length === 1 ? objects[0]! : new ActiveSelection(objects, { canvas: f.canvas }))
}
const spot = (object: FabricObject) => {
  const { left, top } = object.getBoundingRect()
  return { left: Math.round(left), top: Math.round(top) }
}
/** What a block holds in its slots, after placing it. */
function slotsOf(f: FigureCanvas): FabricObject[] {
  const block = f.canvas.getActiveObject()!
  return f.canvas.getObjects().filter((object) => panelIdOf(object) === idOf(block))
}

describe.each([
  ['a sequence', sequenceOfSpaces('arrows')],
  ['a figure grid', figureGrid('grid')],
])('steps of %s', (_, block) => {
  it('stay where they are when aligned or distributed on their own', () => {
    const f = makeFigure()
    f.addBlock(block)
    const steps = slotsOf(f)
    const before = steps.map(spot)
    select(f, steps)
    f.align('left')
    f.align('top')
    f.distribute('horizontal')
    expect(steps.map(spot)).toEqual(before)
    // One on its own doesn't go to the page edge either.
    select(f, [steps[0]!])
    f.align('left')
    expect(spot(steps[0]!)).toEqual(before[0])
  })

  it('are left out when other objects are aligned with them', () => {
    const f = makeFigure()
    f.addBlock(block)
    const steps = slotsOf(f)
    const before = steps.map(spot)
    const loose = f.addShape({ kind: 'rectangle', left: 600, top: 600, width: 50, height: 50, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 0 })
    select(f, [...steps, loose])
    f.align('left')
    expect(steps.map(spot)).toEqual(before)
    // The only object that can move lines up with the page.
    expect(spot(loose).left).toBe(0)
  })
})
