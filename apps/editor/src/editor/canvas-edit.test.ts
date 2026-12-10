// @vitest-environment jsdom
// Delete, multi-selection sizes, mixed values and nudging (BIO-155).
import '../test/canvas-stub'

import type { FabricObject } from 'fabric'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { announceDeletes } from '../screen/undo-toast'
import { FigureCanvas, type CanvasState } from './FigureCanvas'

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

const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

/** A rectangle and an ellipse side by side, with outlines that keep their width when resized. */
function twoShapes(f: FigureCanvas) {
  const rectangle = f.addShape({ kind: 'rectangle', left: 100, top: 100, width: 68, height: 68, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 1.5 })
  const ellipse = f.addShape({ kind: 'ellipse', left: 260, top: 130, rx: 45, ry: 30, fill: '#dbeafe', stroke: '#e69f00', strokeWidth: 6 })
  return { rectangle, ellipse }
}

function info(f: FigureCanvas) {
  let state: CanvasState | undefined
  f.subscribe((next) => (state = next))()
  return state!.selection!
}

/** Where everything is, as the page shows it with nothing selected. */
function boxes(f: FigureCanvas) {
  f.clearSelection()
  const all = f.canvas.getObjects().map((object: FabricObject) => {
    const { left, top, width, height } = object.getBoundingRect()
    return [left, top, width, height].map((value) => Math.round(value * 100) / 100)
  })
  f.selectAll()
  return all
}

describe('typing a size for several objects', () => {
  it('sets the box exactly, and it still reads that after selecting again', () => {
    const f = makeFigure()
    twoShapes(f)
    f.selectAll()
    f.resize({ width: 100 }, false)
    expect(info(f).width).toBeCloseTo(100, 1)
    const sized = boxes(f)
    expect(info(f).width).toBeCloseTo(100, 1)
    expect(boxes(f)).toEqual(sized)
  })

  it('goes back and forth exactly with Undo and Redo', async () => {
    const f = makeFigure()
    twoShapes(f)
    f.selectAll()
    const before = boxes(f)
    f.resize({ height: 40 }, false)
    expect(info(f).height).toBeCloseTo(40, 1)
    const after = boxes(f)
    f.undo()
    await settle()
    expect(boxes(f)).toEqual(before)
    f.redo()
    await settle()
    expect(boxes(f)).toEqual(after)
  })

  it('keeps the proportions when asked', () => {
    const f = makeFigure()
    twoShapes(f)
    f.selectAll()
    const { width, height } = info(f)
    f.resize({ width: width / 2 }, true)
    expect(info(f).width).toBeCloseTo(width / 2, 1)
    expect(info(f).height).toBeCloseTo(height / 2, 1)
  })
})

describe('several objects with different looks', () => {
  it('says which of outline color, width and opacity are mixed', () => {
    const f = makeFigure()
    const { ellipse } = twoShapes(f)
    f.canvas.setActiveObject(ellipse)
    f.change({ opacity: 0.5 })
    f.selectAll()
    expect(info(f)).toMatchObject({ strokeMixed: true, strokeWidthMixed: true, opacityMixed: true })
    expect(info(f).stroke).toBeUndefined()
    f.change({ stroke: '#000000', strokeWidth: 2, opacity: 1 })
    expect(info(f)).toMatchObject({ strokeMixed: false, strokeWidthMixed: false, opacityMixed: false, stroke: '#000000', strokeWidth: 2 })
  })
})

describe('nudging', () => {
  it('gives each selection its own undo step, however quickly one follows the other', async () => {
    const f = makeFigure()
    const { rectangle, ellipse } = twoShapes(f)
    const [first, second] = [rectangle.left, ellipse.left]
    f.canvas.setActiveObject(rectangle)
    f.nudge(1, 0, false)
    f.nudge(1, 0, false)
    f.canvas.setActiveObject(ellipse)
    f.nudge(1, 0, false)
    f.nudge(1, 0, false)
    f.undo()
    await settle()
    const [a, b] = f.canvas.getObjects()
    expect(a!.left).toBe(first + 2)
    expect(b!.left).toBe(second)
  })
})

describe('the Undo toast after deleting', () => {
  function watch(f: FigureCanvas) {
    const toasts = { add: vi.fn<(toast: { title?: unknown; actionProps?: { onClick?: unknown } }) => string>(() => 'toast'), close: vi.fn() }
    announceDeletes(() => toasts as never, f)
    return toasts
  }

  it('says how many objects went, and its Undo brings them back', async () => {
    const f = makeFigure()
    twoShapes(f)
    const toasts = watch(f)
    f.selectAll()
    f.deleteSelection()
    expect(toasts.add.mock.calls[0]?.[0].title).toBe('Deleted 2 objects')
    expect(toasts.close).not.toHaveBeenCalled()
    ;(toasts.add.mock.calls[0]![0].actionProps!.onClick as () => void)()
    await settle()
    expect(f.canvas.getObjects()).toHaveLength(2)
  })

  it('goes once something else changes, so its Undo never takes back another step', () => {
    const f = makeFigure()
    const { rectangle, ellipse } = twoShapes(f)
    const toasts = watch(f)
    f.canvas.setActiveObject(rectangle)
    f.deleteSelection()
    expect(toasts.add.mock.calls[0]?.[0].title).toBe('Deleted 1 object')
    f.canvas.setActiveObject(ellipse)
    f.nudge(1, 0, false)
    expect(toasts.close).toHaveBeenCalledWith('toast')
  })

  it('stays away when objects are cut, which keeps them on the clipboard', async () => {
    const f = makeFigure()
    twoShapes(f)
    const toasts = watch(f)
    f.selectAll()
    await f.cut()
    expect(f.canvas.getObjects()).toHaveLength(0)
    expect(toasts.add).not.toHaveBeenCalled()
  })
})
