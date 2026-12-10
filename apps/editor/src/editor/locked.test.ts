// @vitest-environment jsdom
/* Locked objects stay as they are, and trying to change one says so (BIO-154). */
import '../test/canvas-stub'

import { IText, Point, util, type FabricObject, type TPointerEvent } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { measureText } from './ChartObject'
import { createChart, textBox } from './chart-model'
import { FigureCanvas, FigureGroup, type LockedNotice } from './FigureCanvas'
import { PanelBlock, panelIdOf } from './panel-block'
import type { TableObject } from './TableObject'

let figure: FigureCanvas | undefined
let notices: LockedNotice[] = []

afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 1000, height: 800 })
  notices = []
  figure.onLockedAttempt((notice) => notices.push(notice))
  return figure
}

/** Mouse events the way a browser sends them to the canvas. */
function pointer(figure: FigureCanvas) {
  const upper = figure.canvas.upperCanvasEl
  const at = (type: string, x: number, y: number, target: EventTarget, detail = 1) =>
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, detail }))
  return {
    press: (x: number, y: number) => at('mousedown', x, y, upper),
    move: (x: number, y: number) => at('mousemove', x, y, document),
    release: (x: number, y: number) => at('mouseup', x, y, document),
    drag(from: [number, number], to: [number, number]) {
      this.press(...from)
      for (let step = 1; step <= 5; step++) this.move(from[0] + ((to[0] - from[0]) * step) / 5, from[1] + ((to[1] - from[1]) * step) / 5)
      this.release(...to)
    },
    doubleClick(x: number, y: number) {
      this.press(x, y)
      this.release(x, y)
      this.press(x, y)
      this.release(x, y)
      at('dblclick', x, y, upper, 2)
    },
  }
}

const box = (f: FigureCanvas, left: number, top: number) => f.addShape({ kind: 'rectangle', left, top, width: 100, height: 80, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 1 })

/** Select one object and lock it. */
function lock(f: FigureCanvas, object: FabricObject): void {
  f.canvas.discardActiveObject()
  f.canvas.setActiveObject(object)
  f.toggleLock()
}

/** A locked rectangle and a free one. */
function lockedAndFree() {
  const f = makeFigure()
  const locked = box(f, 100, 100)
  const free = box(f, 400, 300)
  lock(f, locked)
  return { f, locked, free }
}

describe('deleting', () => {
  it('keeps a locked object and says so, with Delete or Cut', async () => {
    const { f, locked } = lockedAndFree()
    f.deleteSelection()
    await f.cut()
    expect(f.canvas.getObjects()).toContain(locked)
    expect(notices).toEqual(['locked', 'locked'])
  })

  it('removes only what is free from a selection holding a locked object', () => {
    const { f, locked } = lockedAndFree()
    f.selectAll()
    f.deleteSelection()
    expect(f.canvas.getObjects()).toEqual([locked])
    expect(notices).toEqual(['kept'])
  })

  it('leaves a locked object that sat in a deleted panel, on the page and free of it', () => {
    const f = makeFigure()
    f.addPanel()
    const panel = f.canvas.getObjects().find((object) => object instanceof PanelBlock)!
    const inside = box(f, 400, 350)
    Object.assign(inside, { panelId: (panel as FabricObject & { figureId?: string }).figureId })
    lock(f, inside)
    f.canvas.discardActiveObject()
    f.canvas.setActiveObject(panel)
    f.deleteSelection()
    expect(f.canvas.getObjects()).toEqual([inside])
    expect(panelIdOf(inside)).toBeUndefined()
  })
})

describe('grouping', () => {
  it('locks a group that holds a locked object, which then cannot be dragged or ungrouped', () => {
    const { f } = lockedAndFree()
    f.selectAll()
    f.group()
    const group = f.canvas.getObjects()[0] as FigureGroup
    const { left, top } = group
    expect(group.lockMovementX).toBe(true)
    f.canvas.renderAll()
    pointer(f).drag([150, 140], [250, 240])
    expect([group.left, group.top]).toEqual([left, top])
    f.canvas.setActiveObject(group)
    f.ungroup()
    expect(f.canvas.getObjects()).toEqual([group])
    expect(notices).toEqual(['grouped', 'locked', 'locked'])
  })
})

describe('moving', () => {
  it('says so when a locked object is dragged, once per drag', () => {
    const { f, locked } = lockedAndFree()
    f.canvas.discardActiveObject()
    f.canvas.renderAll()
    const { left } = locked
    pointer(f).drag([150, 140], [300, 140])
    expect(locked.left).toBe(left)
    expect(notices).toEqual(['locked'])
  })

  it('keeps a selection of several in place when one of them is locked', () => {
    const { f, locked, free } = lockedAndFree()
    const places = () => [locked.left, locked.top, free.left, free.top]
    const before = places()
    f.selectAll()
    f.canvas.renderAll()
    pointer(f).drag([150, 140], [250, 240])
    f.canvas.discardActiveObject()
    expect(places()).toEqual(before)
    expect(notices).toEqual(['locked'])
  })

  it('leaves a locked object where it is when aligning or nudging', () => {
    const { f, locked, free } = lockedAndFree()
    const { left } = locked
    f.selectAll()
    f.align('left')
    f.canvas.discardActiveObject()
    expect(locked.left).toBe(left)
    expect(free.left).toBeCloseTo(left, 0)
    f.canvas.setActiveObject(locked)
    f.nudge(1, 0, false)
    expect(notices).toEqual(['kept', 'locked'])
  })
})

describe('a locked table', () => {
  function lockedTable() {
    const f = makeFigure()
    f.addTable()
    const table = f.canvas.getActiveObject() as TableObject
    const bounds = table.getBoundingRect()
    lock(f, table)
    f.canvas.renderAll()
    return { f, table, x: bounds.left + 8, y: bounds.top + 8 }
  }

  it('takes no typing: not by double-click, and not from the keyboard on picked cells', () => {
    const { f, table, x, y } = lockedTable()
    pointer(f).doubleClick(x, y)
    expect(table.editingCell).toBeUndefined()
    table.cellRange = { r0: 0, c0: 0, r1: 0, c1: 0 }
    const before = structuredClone(table.table)
    const key = (name: string) => f.tableKey({ key: name, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })
    expect([key('x'), key('Enter'), key('Delete')]).toEqual([true, true, true])
    expect(table.editingCell).toBeUndefined()
    expect(table.table).toEqual(before)
    expect(notices).toEqual(['locked', 'locked', 'locked', 'locked'])
  })

  it('keeps its rows and columns', () => {
    const { f, table } = lockedTable()
    const rows = table.table.cells.length
    f.tableCommand('row-below')
    expect(table.table.cells).toHaveLength(rows)
    expect(notices).toEqual(['locked'])
  })
})

describe('a locked chart', () => {
  it('opens no text editor on a double-click', () => {
    const f = makeFigure()
    const chart = f.addChart(createChart('bar', 'sd'), { x: 100, y: 100 })
    lock(f, chart)
    const title = chart.drawing().texts.find((t) => t.role.kind === 'title')!
    const at = textBox(title, measureText)
    const scenePoint = util.transformPoint(new Point(at.x + at.width / 2 - chart.width / 2, at.y + at.height / 2 - chart.height / 2), chart.calcTransformMatrix())
    f.canvas.fire('mouse:dblclick', { e: new MouseEvent('dblclick') as unknown as TPointerEvent, target: chart, scenePoint } as never)
    expect(f.canvas.getActiveObject()).not.toBeInstanceOf(IText)
    expect(notices).toEqual(['locked'])
  })
})
