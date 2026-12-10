// @vitest-environment jsdom
import '../test/canvas-stub'

import { ActiveSelection } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { FigureCanvas } from './FigureCanvas'

let figures: FigureCanvas[] = []

afterEach(async () => {
  for (const figure of figures) await figure.dispose()
  figures = []
})

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  const figure = new FigureCanvas(element, { width: 1000, height: 800 })
  figures.push(figure)
  return figure
}

const addBox = (figure: FigureCanvas, left: number) => figure.addShape({ kind: 'rectangle', left, top: 100, width: 100, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })

describe('deleting the selection', () => {
  it('never deletes a locked object', () => {
    const f = makeFigure()
    const box = addBox(f, 100)
    f.canvas.setActiveObject(box)
    f.toggleLock()
    f.deleteSelection()
    expect(f.canvas.getObjects()).toContain(box)
  })

  it('deletes the unlocked objects of a selection and keeps the locked one', () => {
    const f = makeFigure()
    const locked = addBox(f, 100)
    f.canvas.setActiveObject(locked)
    f.toggleLock()
    const free = addBox(f, 400)
    f.canvas.setActiveObject(new ActiveSelection([locked, free], { canvas: f.canvas }))
    f.deleteSelection()
    expect(f.canvas.getObjects()).toContain(locked)
    expect(f.canvas.getObjects()).not.toContain(free)
  })
})
