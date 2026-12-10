// @vitest-environment jsdom
import '../test/canvas-stub'

import { ActiveSelection, IText, Rect,Textbox, type FabricObject, type Group } from 'fabric'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FigureCanvas, type CanvasState } from './FigureCanvas'
import type { Connector } from './Connector'
import type { TableObject } from './TableObject'
import { setText } from './table-model'
import { libraryIcons, loadIconSvg } from './icon-library'
import { labelCorners, labelOf, bracketTextArea } from './shape-text'
import { measureText } from './ChartObject'
import { textBox } from './chart-model'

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

function pointer(figure: FigureCanvas) {
  const upper = figure.canvas.upperCanvasEl
  const at = (type: string, x: number, y: number, target: EventTarget, detail = 1) =>
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, detail }))
  return {
    press: (x: number, y: number) => at('mousedown', x, y, upper),
    move: (x: number, y: number) => at('mousemove', x, y, document),
    release: (x: number, y: number) => at('mouseup', x, y, document),
    click(x: number, y: number) {
      this.press(x, y)
      this.release(x, y)
    },
    drag(from: [number, number], to: [number, number]) {
      this.press(...from)
      for (let step = 1; step <= 5; step++) this.move(from[0] + ((to[0] - from[0]) * step) / 5, from[1] + ((to[1] - from[1]) * step) / 5)
      this.release(...to)
    },
    doubleClick(x: number, y: number) {
      this.click(x, y)
      this.click(x, y)
      at('dblclick', x, y, upper, 2)
    },
  }
}

function addText(figure: FigureCanvas): IText {
  const text = figure.addShape({ kind: 'text', left: 50, top: 50, text: 'Hello world', fontSize: 200, fill: '#1f2937' }) as IText
  figure.canvas.renderAll()
  return text
}

describe('moving and editing text with the Select tool', () => {
  it('drags a selected text to move it, without starting to type (bug: it highlighted letters)', () => {
    const f = makeFigure()
    const text = addText(f)
    const mouse = pointer(f)
    mouse.click(62, 100)
    expect(f.canvas.getActiveObject()).toBe(text)
    mouse.drag([62, 100], [162, 150])
    expect(text.isEditing).toBe(false)
    expect(text.left).toBeCloseTo(150)
    expect(text.top).toBeCloseTo(100)
  })

  it('a second click on a selected text keeps it selected as an object', () => {
    const f = makeFigure()
    const text = addText(f)
    const mouse = pointer(f)
    mouse.click(62, 100)
    mouse.click(62, 100)
    expect(f.canvas.getActiveObject()).toBe(text)
    expect(text.isEditing).toBe(false)
  })

  it('a double-click starts typing with the clicked word selected', () => {
    const f = makeFigure()
    const text = addText(f)
    pointer(f).doubleClick(62, 100)
    expect(text.isEditing).toBe(true)
    expect([text.selectionStart, text.selectionEnd]).toEqual([0, 5])
  })

  it('a double tap with a finger starts typing in a text (bug: phones could not edit text)', () => {
    const f = makeFigure()
    const text = addText(f)
    const upper = f.canvas.upperCanvasEl
    const tap = (timeStamp: number) => {
      for (const type of ['mousedown', 'mouseup']) {
        const event = new MouseEvent(type, { clientX: 62, clientY: 100, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1 })
        Object.defineProperties(event, { pointerType: { value: 'touch' }, timeStamp: { value: timeStamp } })
        ;(type === 'mousedown' ? upper : document).dispatchEvent(event)
      }
    }
    tap(1000)
    tap(1200)
    expect(text.isEditing).toBe(true)
    text.exitEditing()
  })

  it('a drag while typing highlights letters instead of moving the text', () => {
    const f = makeFigure()
    const text = addText(f)
    const mouse = pointer(f)
    mouse.doubleClick(62, 100)
    mouse.drag([86, 100], [97, 100])
    expect(text.left).toBe(50)
    expect([text.selectionStart, text.selectionEnd]).toEqual([7, 9])
  })

  it('Ctrl+Enter stops typing and lets go of the text, like clicking empty page', () => {
    const f = makeFigure()
    const text = addText(f)
    pointer(f).doubleClick(62, 100)
    f.finishTyping()
    expect(text.isEditing).toBe(false)
    expect(f.canvas.getActiveObject()).toBeUndefined()
  })

  it('clicking empty page stops typing', () => {
    const f = makeFigure()
    const text = addText(f)
    const mouse = pointer(f)
    mouse.doubleClick(62, 100)
    mouse.click(900, 700)
    expect(text.isEditing).toBe(false)
  })
})

function addBox(figure: FigureCanvas): FabricObject {
  const box = figure.addShape({ kind: 'rectangle', left: 100, top: 100, width: 200, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1.5 })
  figure.canvas.renderAll()
  return box
}

function type(text: IText, characters: string): void {
  text.insertChars(characters, undefined, text.selectionStart, text.selectionEnd)
  text.fire('changed')
}

const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('text inside shapes', () => {
  it('a double-click on a shape starts typing in it, and the text stays with the shape', async () => {
    const f = makeFigure()
    const box = addBox(f)
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    expect(editing.isEditing).toBe(true)
    type(editing, 'Nucleus')
    editing.exitEditing()
    await settle()
    expect(labelOf(box)?.text).toBe('Nucleus')
    expect(f.canvas.getActiveObject()).toBe(box)
    expect(f.canvas.getObjects()).toEqual([box])
    expect(f.toSVG()).toContain('Nucleus')
  })

  it("a double tap with a finger on a shape starts typing in it; two slow taps don't", () => {
    const f = makeFigure()
    addBox(f)
    const upper = f.canvas.upperCanvasEl
    const tap = (timeStamp: number) => {
      for (const type of ['mousedown', 'mouseup']) {
        const event = new MouseEvent(type, { clientX: 200, clientY: 150, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1 })
        Object.defineProperties(event, { pointerType: { value: 'touch' }, timeStamp: { value: timeStamp } })
        ;(type === 'mousedown' ? upper : document).dispatchEvent(event)
      }
    }
    tap(1000)
    tap(2000)
    expect((f.canvas.getActiveObject() as IText).isEditing).toBeFalsy()
    tap(2200)
    const editing = f.canvas.getActiveObject() as IText
    expect(editing.isEditing).toBe(true)
    editing.exitEditing()
  })

  it('undo takes the typed text back out of the shape', async () => {
    const f = makeFigure()
    const box = addBox(f)
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'Nucleus')
    editing.exitEditing()
    await settle()
    f.undo()
    await settle()
    expect(labelOf(f.canvas.getObjects()[0]!)).toBeUndefined()
    f.redo()
    await settle()
    expect(labelOf(f.canvas.getObjects()[0]!)?.text).toBe('Nucleus')
    expect(box).toBeDefined()
  })

  it('"Grow shape" makes the shape wider for a long line, keeping its middle, and taller for new lines', () => {
    const f = makeFigure()
    const box = addBox(f)
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    const middle = box.getCenterPoint().x
    type(editing, 'word '.repeat(120).trim())
    expect(box.width * box.scaleX).toBeGreaterThan(240)
    expect(box.getCenterPoint().x).toBeCloseTo(middle)
    expect(box.height * box.scaleY).toBe(100)
    type(editing, '\na\nb\nc\nd\ne')
    expect(box.height * box.scaleY).toBeGreaterThan(100)
    expect(box.top).toBeCloseTo(100)
  })

  it('"Wrap text" keeps the width, wraps the lines and makes the shape taller', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.setTextFit('wrap')
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, Array.from({ length: 12 }, () => 'word '.repeat(80)).join('\n'))
    expect(box.width * box.scaleX).toBeCloseTo(200)
    expect(box.height * box.scaleY).toBeGreaterThan(200)
    expect(box.top).toBe(100)
  })

  it('"Shrink text" keeps the shape the same size and draws the text smaller', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.setTextFit('shrink')
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'a\nb\nc\nd\ne\nf')
    expect(box.height * box.scaleY).toBe(100)
    expect(editing.scaleY).toBeLessThan(1)
    expect(editing.getScaledHeight()).toBeLessThanOrEqual(100)
  })

  it('Ctrl+Enter puts the typed text into the shape and keeps the shape selected', async () => {
    const f = makeFigure()
    const box = addBox(f)
    pointer(f).doubleClick(200, 150)
    type(f.canvas.getActiveObject() as IText, 'Nucleus')
    f.finishTyping()
    await settle()
    expect(labelOf(box)?.text).toBe('Nucleus')
    expect(f.canvas.getObjects()).toEqual([box])
    expect(f.canvas.getActiveObject()).toBe(box)
  })

  it('while its side handle is dragged in, a shape stays wide enough for its text (not only once let go)', () => {
    const f = makeFigure()
    const box = addBox(f)
    Object.assign(box, { label: { text: 'Nucleus nucleolus', styles: {}, fontSize: 400, lineHeight: 1, textAlign: 'center' } })
    f.canvas.renderAll()
    const mouse = pointer(f)
    mouse.press(301, 151)
    mouse.move(250, 151)
    mouse.move(150, 151)
    expect(box.width * box.scaleX).toBeGreaterThan(170)
    mouse.release(150, 151)
  })

  it('a shape dragged shorter than its wrapped text gets wider instead of springing back', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.setTextFit('wrap')
    Object.assign(box, { label: { text: 'word '.repeat(60).trim(), styles: {}, fontSize: 40, textAlign: 'center' } })
    f.canvas.renderAll()
    const mouse = pointer(f)
    mouse.press(201, 201)
    mouse.move(201, 180)
    mouse.move(201, 162)
    mouse.release(201, 162)
    expect(box.height * box.scaleY).toBeCloseTo(61, 0)
    expect(box.width * box.scaleX).toBeGreaterThan(300)
  })

  it('lines and arrows take no text', () => {
    const f = makeFigure()
    f.addShape({ kind: 'line', points: [100, 100, 300, 100], stroke: '#000000', strokeWidth: 2 })
    pointer(f).doubleClick(200, 100)
    expect(f.canvas.getActiveObject()).not.toBeInstanceOf(IText)
  })
})

describe('shape text fitting (BIO-134)', () => {
  function dragSide(figure: FigureCanvas, handle: 'ml' | 'mr', dx: number) {
    const object = figure.canvas.getActiveObject()!
    object.setCoords()
    const { x, y } = object.oCoords[handle]!
    pointer(figure).drag([x, y], [x + dx, y])
  }

  it('a side handle re-wraps plain text instead of stretching its letters', () => {
    const f = makeFigure()
    const text = f.addShape({ kind: 'text', left: 100, top: 100, text: 'Hello world', fontSize: 400, fill: '#1f2937' }) as IText
    f.canvas.setActiveObject(text)
    f.canvas.renderAll()
    const before = { width: text.width, height: text.height }
    dragSide(f, 'mr', -50)
    const after = f.canvas.getObjects()[0] as Textbox
    expect(after).toBeInstanceOf(Textbox)
    expect(f.canvas.getObjects()).toHaveLength(1)
    expect(f.canvas.getActiveObject()).toBe(after)
    expect([after.scaleX, after.scaleY, after.fontSize, after.text]).toEqual([1, 1, 400, 'Hello world'])
    expect(after.width).toBeLessThan(before.width)
    expect(after.height).toBeGreaterThan(before.height * 1.5)
    expect(Object.keys(after.controls)).not.toContain('mb')
    dragSide(f, 'mr', 100)
    expect([after.scaleX, after.height]).toEqual([1, before.height])
  })

  it('"Shrink text" stops at 6 pt, then makes the shape taller and stays on Shrink', () => {
    const f = makeFigure()
    const box = f.addShape({ kind: 'rectangle', left: 100, top: 100, width: 60, height: 20, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    f.canvas.setActiveObject(box)
    f.setTextFit('shrink')
    f.canvas.renderAll()
    pointer(f).doubleClick(130, 110)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'word '.repeat(120).trim())
    expect(editing.fontSize * editing.scaleY).toBeCloseTo((6 * 96) / 72)
    expect(box.height * box.scaleY).toBeGreaterThan(20)
    expect((box as unknown as { textFit: string }).textFit).toBe('shrink')
    editing.exitEditing()
  })

  it('"Wrap text" breaks a word longer than the line between its letters', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.setTextFit('wrap')
    Object.assign(box, { label: { text: 'abcdefghijklmnopqrstuvwxyz0123456789', styles: {}, fontSize: 400, textAlign: 'center' } })
    const xs = labelCorners(box)!.map((corner) => corner.x)
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(100 - 3)
    expect(Math.max(...xs)).toBeLessThanOrEqual(300 + 4)
  })

  it('"Wrap text" keeps every line inside the slanted sides of a narrow triangle', () => {
    const f = makeFigure()
    const triangle = f.addShape({ kind: 'path', shape: 'triangle', left: 100, top: 100, width: 80, height: 80, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    f.canvas.setActiveObject(triangle)
    Object.assign(triangle, { label: { text: 'Hello world', styles: {}, fontSize: 400, lineHeight: 1, textAlign: 'center' } })
    f.setTextFit('wrap')
    const [topLeft, topRight, bottomRight] = labelCorners(triangle)!
    const height = triangle.height * triangle.scaleY
    expect(triangle.width * triangle.scaleX).toBeCloseTo(80)
    expect(topRight!.x - topLeft!.x - 6).toBeLessThanOrEqual((80 * (topLeft!.y + 3 - 100)) / height)
    expect(bottomRight!.y - 3).toBeLessThanOrEqual(100 + height)
  })

  it('"Grow shape" scales a slanted shape both ways, also once its text wraps (bug: it only got taller)', () => {
    const f = makeFigure()
    const triangle = f.addShape({ kind: 'path', shape: 'triangle', left: 100, top: 100, width: 80, height: 200, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    f.canvas.setActiveObject(triangle)
    Object.assign(triangle, { label: { text: 'word '.repeat(8).trim(), styles: {}, fontSize: 400, lineHeight: 1, textAlign: 'center' } })
    f.setTextFit('wrap')
    f.setTextFit('grow')
    const before = { width: triangle.width * triangle.scaleX, height: triangle.height * triangle.scaleY }
    f.typeInSelectedShape()
    const editing = f.canvas.getActiveObject() as IText
    type(editing, ' word'.repeat(30))
    const width = triangle.width * triangle.scaleX
    expect(width).toBeGreaterThan(before.width * 1.2)
    expect((triangle.height * triangle.scaleY) / width).toBeCloseTo(before.height / before.width)
    editing.exitEditing()
  })

  it('"Shrink text" grows a slanted shape both ways once at its smallest (bug: it only got taller)', () => {
    const f = makeFigure()
    const triangle = f.addShape({ kind: 'path', shape: 'triangle', left: 100, top: 100, width: 80, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    f.canvas.setActiveObject(triangle)
    f.setTextFit('shrink')
    f.typeInSelectedShape()
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'word '.repeat(300).trim())
    const width = triangle.width * triangle.scaleX
    expect(width).toBeGreaterThan(100)
    expect((triangle.height * triangle.scaleY) / width).toBeCloseTo(100 / 80)
    expect(editing.fontSize * editing.scaleY).toBeCloseTo((6 * 96) / 72)
    editing.exitEditing()
  })

  it.each(['left', 'right', 'top', 'bottom'] as const)("a pie's text can sit on its %s side", (side) => {
    const f = makeFigure()
    const pie = f.addShape({ kind: 'path', shape: 'pie', left: 300, top: 300, width: 100, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    Object.assign(pie, { label: { text: 'Label', styles: {}, fontSize: 400, lineHeight: 1, textAlign: 'left' } })
    f.canvas.setActiveObject(pie)
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    f.setTextSide(side)
    const corners = labelCorners(pie)!
    const xs = corners.map((corner) => corner.x)
    const ys = corners.map((corner) => corner.y)
    const beside = { left: Math.max(...xs) < 300, right: Math.min(...xs) > 400, top: Math.max(...ys) < 300, bottom: Math.min(...ys) > 400 }
    expect(beside).toEqual({ left: false, right: false, top: false, bottom: false, [side]: true })
    expect(state?.selection?.textSide).toBe(side)
  })

  function emptyPie(figure: FigureCanvas) {
    const pie = figure.addShape({ kind: 'path', shape: 'pie', left: 300, top: 300, width: 100, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    figure.canvas.setActiveObject(pie)
    figure.canvas.renderAll()
    const at: Record<'top' | 'bottom' | 'left' | 'right', [number, number]> = { top: [350, 275], bottom: [350, 427], left: [248, 350], right: [452, 350] }
    return { pie, at, side: () => (pie as unknown as { textSide?: string }).textSide }
  }

  it.each(['top', 'bottom', 'left', 'right'] as const)('a click in the empty text area on a pie\'s %s side types there', (side) => {
    const f = makeFigure()
    const { at, side: picked } = emptyPie(f)
    pointer(f).click(...at[side])
    const editing = f.canvas.getActiveObject() as IText
    expect(editing.isEditing).toBe(true)
    expect(picked()).toBe(side)
    editing.exitEditing()
  })

  it("a pie's other text areas can be clicked until the first letter, and again once the text is cleared", async () => {
    const f = makeFigure()
    const { pie, at, side } = emptyPie(f)
    const mouse = pointer(f)
    mouse.click(...at.top)
    mouse.click(...at.left)
    await settle()
    let editing = f.canvas.getActiveObject() as IText
    expect([editing.isEditing, side()]).toEqual([true, 'left'])
    type(editing, 'A')
    mouse.click(...at.bottom)
    await settle()
    expect([editing.isEditing, side(), labelOf(pie)?.text]).toEqual([false, 'left', 'A'])
    f.canvas.setActiveObject(pie)
    f.typeInSelectedShape()
    editing = f.canvas.getActiveObject() as IText
    editing.selectionStart = 0
    editing.selectionEnd = 1
    type(editing, '')
    mouse.click(...at.right)
    editing = f.canvas.getActiveObject() as IText
    expect([editing.isEditing, side()]).toEqual([true, 'right'])
    editing.exitEditing()
  })

  it('text in a pie sits beside it, and the pie keeps its size', () => {
    const f = makeFigure()
    const pie = f.addShape({ kind: 'path', shape: 'pie', left: 100, top: 100, width: 100, height: 100, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })
    f.canvas.renderAll()
    pointer(f).doubleClick(130, 160)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'a long label beside the pie '.repeat(10))
    editing.exitEditing()
    expect(pie.width * pie.scaleX).toBeCloseTo(100)
    expect(pie.height * pie.scaleY).toBeCloseTo(100)
    expect(Math.min(...labelCorners(pie)!.map((corner) => corner.x))).toBeGreaterThan(200)
  })
})

function shrunkAndWrapped(figure: FigureCanvas): FabricObject {
  const box = addBox(figure)
  figure.canvas.setActiveObject(box)
  figure.setTextFit('shrink')
  Object.assign(box, { label: { text: 'word '.repeat(600).trim(), styles: {}, fontSize: 16, textAlign: 'center' } })
  figure.canvas.renderAll()
  return box
}

describe('switching the fit keeps what is seen', () => {
  it('Shrink to Grow keeps the shrunk size and the line width, and later text makes the shape taller', () => {
    const f = makeFigure()
    const box = shrunkAndWrapped(f)
    f.setTextFit('grow')
    expect(labelOf(box)?.fontSize).toBeCloseTo((6 * 96) / 72)
    expect(box.width * box.scaleX).toBeCloseTo(200)
    expect(box.height * box.scaleY).toBeCloseTo(100)
    pointer(f).doubleClick(200, 150)
    type(f.canvas.getActiveObject() as IText, '\nmore'.repeat(80))
    expect(box.width * box.scaleX).toBeCloseTo(200)
    expect(box.height * box.scaleY).toBeGreaterThan(100)
  })

  it('Shrink to Wrap keeps the shrunk size instead of going back to the bigger one', () => {
    const f = makeFigure()
    const box = shrunkAndWrapped(f)
    f.setTextFit('wrap')
    expect(labelOf(box)?.fontSize).toBeCloseTo((6 * 96) / 72)
    expect(box.width * box.scaleX).toBeCloseTo(200)
    expect(box.height * box.scaleY).toBeCloseTo(100)
  })
})

describe("picking a shape's text with one click", () => {
  function selectedBoxWithText(figure: FigureCanvas): FabricObject {
    const box = addBox(figure)
    Object.assign(box, { label: { text: 'Nucleus', styles: {}, fontSize: 16, textAlign: 'center' } })
    figure.canvas.setActiveObject(box)
    figure.canvas.renderAll()
    return box
  }

  it('a click on the text of a selected shape picks it without typing, and styles then go to that text', async () => {
    const f = makeFigure()
    const box = selectedBoxWithText(f)
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    pointer(f).click(200, 150)
    expect(state?.selection?.textPicked).toBe(true)
    expect(f.canvas.getActiveObject()).toBe(box)
    expect(state?.selection?.typingInShape).toBeUndefined()
    await f.changeShapeText({ size: 30 })
    expect(labelOf(box)?.fontSize).toBe(30)
  })

  it('a click beside the text, or on a shape not yet selected, does not pick it', () => {
    const f = makeFigure()
    const box = addBox(f)
    Object.assign(box, { label: { text: 'Nucleus', styles: {}, fontSize: 16, textAlign: 'center' } })
    f.canvas.discardActiveObject()
    f.canvas.renderAll()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    pointer(f).click(200, 150)
    expect(f.canvas.getActiveObject()).toBe(box)
    expect(state?.selection?.textPicked).toBeUndefined()
    pointer(f).click(200, 150)
    expect(state?.selection?.textPicked).toBe(true)
    pointer(f).click(120, 110)
    expect(state?.selection?.textPicked).toBeUndefined()
  })
})

describe('styling while typing in a shape', () => {
  it('on "Shrink text", the panel follows the size the text is drawn at while typing', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.setTextFit('shrink')
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    pointer(f).doubleClick(200, 150)
    type(f.canvas.getActiveObject() as IText, 'word '.repeat(150))
    expect(state?.selection?.text?.size).toBeLessThan(16)
  })

  it('the panel shows the shape with the look of the text, and colors go to the shape', () => {
    const f = makeFigure()
    const box = addBox(f)
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    pointer(f).doubleClick(200, 150)
    type(f.canvas.getActiveObject() as IText, 'Nucleus')
    f.change({ fill: '#ff0000' })
    expect(state?.selection).toMatchObject({ kind: 'shape', textFit: 'grow', text: { size: 16 } })
    expect(box.fill).toBe('#ff0000')
    expect((f.canvas.getActiveObject() as IText).isEditing).toBe(true)
  })

  it('shrunk text shows the size it is drawn at, and a size set on highlighted letters is the size they get next to the rest', async () => {
    const f = makeFigure()
    addBox(f)
    f.setTextFit('shrink')
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'word '.repeat(117).trim())
    const drawn = f.textStyle()?.size ?? 0
    expect(drawn).toBeCloseTo(16 * editing.scaleX, 1)
    expect(drawn).toBeLessThan(16)
    editing.selectionStart = 0
    editing.selectionEnd = 4
    await f.changeText({ size: 20 })
    expect(editing.getStyleAtPosition(0, true).fontSize! / editing.getStyleAtPosition(10, true).fontSize!).toBeCloseTo(20 / drawn, 1)
  })
})

describe('a selected shape with text, not typed in', () => {
  it('shows the look of its text, and a change goes onto all of it', async () => {
    const f = makeFigure()
    const box = addBox(f)
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    pointer(f).doubleClick(200, 150)
    const editing = f.canvas.getActiveObject() as IText
    type(editing, 'Nucleus')
    editing.exitEditing()
    await settle()
    expect(f.canvas.getActiveObject()).toBe(box)
    expect(state?.selection?.text).toMatchObject({ size: 16, weight: 400 })
    await f.changeText({ weight: 700 })
    expect(labelOf(box)).toMatchObject({ text: 'Nucleus', fontWeight: 700 })
    expect(state?.selection?.text).toMatchObject({ weight: 700 })
  })
})

describe('the text look of a shape, before it holds text', () => {
  it('keeps a look set on a shape without text, and typing starts in it', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    await f.changeShapeText({ weight: 700 })
    expect(labelOf(box)).toMatchObject({ text: '', fontWeight: 700 })
    pointer(f).doubleClick(200, 150)
    expect((f.canvas.getActiveObject() as IText).fontWeight).toBe(700)
  })

  it('gives the next shape the text look set with nothing selected', async () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    await f.changeShapeText({ weight: 700, align: 'left' })
    expect(state?.nextShapeText).toMatchObject({ weight: 700, align: 'left' })
    f.setDrawChoice({ shape: 'rounded' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    expect(labelOf(f.canvas.getActiveObject()!)).toMatchObject({ text: '', fontWeight: 700, textAlign: 'left' })
  })
})

describe('the look of new shapes', () => {
  it('a placed shape takes the look set in the Shapes panel', () => {
    const f = makeFigure()
    f.setDrawChoice({ style: { fill: '#ff0000', opacity: 0.5 } })
    f.setTool('rectangle')
    pointer(f).click(300, 300)
    const placed = f.canvas.getObjects()[0]
    expect(placed?.fill).toBe('#ff0000')
    expect(placed?.opacity).toBe(0.5)
  })

  it('a bracket takes text, beside its point, without growing (and clicking the text picks it)', async () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'brace' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const bracket = f.canvas.getActiveObject()!
    const size = { width: bracket.width * bracket.scaleX, height: bracket.height * bracket.scaleY }
    f.typeInSelectedShape()
    const box = f.canvas.getActiveObject() as IText
    expect(box).toBeInstanceOf(IText)
    box.insertChars('Immune cells', undefined, 0)
    box.fire('changed')
    const right = bracket.getBoundingRect().left + bracket.getBoundingRect().width
    expect(box.getBoundingRect().left).toBeGreaterThan(right)
    expect(box.getCenterPoint().y).toBeCloseTo(bracket.getCenterPoint().y)
    f.finishTyping()
    expect(labelOf(bracket)?.text).toBe('Immune cells')
    expect(bracket.width * bracket.scaleX).toBeCloseTo(size.width)
    expect(bracket.height * bracket.scaleY).toBeCloseTo(size.height)
    await new Promise((done) => setTimeout(done))
    f.canvas.discardActiveObject()
    f.canvas.renderAll()
    const [topLeft, , bottomRight] = labelCorners(bracket)!
    expect(topLeft!.x).toBeGreaterThan(right)
    pointer(f).click((topLeft!.x + bottomRight!.x) / 2, (topLeft!.y + bottomRight!.y) / 2)
    expect(f.canvas.getActiveObject()).toBe(bracket)
  })

  it('a click in the empty text area beside a placed bracket starts typing there', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'brace' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const bracket = f.canvas.getActiveObject()!
    f.setTool('select')
    f.canvas.setActiveObject(bracket)
    const [topLeft, , bottomRight] = bracketTextArea(bracket)!.corners
    pointer(f).click((topLeft!.x + bottomRight!.x) / 2, (topLeft!.y + bottomRight!.y) / 2)
    const box = f.canvas.getActiveObject() as IText
    expect(box).toBeInstanceOf(IText)
    expect(box.isEditing).toBe(true)
    expect(box.getBoundingRect().left).toBeGreaterThan(bracket.getBoundingRect().left + bracket.getBoundingRect().width)
  })

  it('a double-click in the empty text area beside a bracket also starts typing (bug: it let go of the bracket)', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'brace' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const bracket = f.canvas.getActiveObject()!
    f.setTool('select')
    f.canvas.setActiveObject(bracket)
    const [topLeft, , bottomRight] = bracketTextArea(bracket)!.corners
    pointer(f).doubleClick((topLeft!.x + bottomRight!.x) / 2, (topLeft!.y + bottomRight!.y) / 2)
    const box = f.canvas.getActiveObject() as IText
    expect(box).toBeInstanceOf(IText)
    expect(box.isEditing).toBe(true)
  })

  it('a mirrored bracket has its text on the left', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'bracket' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const bracket = f.canvas.getActiveObject()!
    bracket.set({ flipX: true })
    f.typeInSelectedShape()
    const box = f.canvas.getActiveObject() as IText
    box.insertChars('Label', undefined, 0)
    box.fire('changed')
    expect(box.getBoundingRect().left + box.getBoundingRect().width).toBeLessThan(bracket.getBoundingRect().left)
  })

  it('opening the Text tab starts typing in the selected shape, with the cursor after its text', () => {
    const f = makeFigure()
    const shape = addBox(f)
    Object.assign(shape, { label: { text: 'Cell', styles: {}, fontSize: 16, textAlign: 'center' } })
    f.canvas.setActiveObject(shape)
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    f.typeInSelectedShape()
    const box = f.canvas.getActiveObject() as IText
    expect(box.isEditing).toBe(true)
    expect(box.selectionStart).toBe(4)
    expect(state?.selection?.typingInShape).toBe(true)
  })

  it('switches a bracket between square and curly, keeping where it is', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'bracket' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const square = f.canvas.getActiveObject()!
    const center = square.getCenterPoint()
    f.setBracketStyle('brace')
    const curly = f.canvas.getActiveObject() as FabricObject & { shapeKind?: string }
    expect(curly.shapeKind).toBe('brace')
    expect(curly.getCenterPoint().x).toBeCloseTo(center.x)
    expect(curly.getCenterPoint().y).toBeCloseTo(center.y)
    expect(f.canvas.getObjects()).toHaveLength(1)
    expect(f.drawChoice.shape).toBe('brace')
  })

  it('a double bracket made wider keeps its brackets at its edges, as deep as before, also while being resized', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'double-bracket' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const shape = f.canvas.getActiveObject() as Shaped & { path: [string, number, number][]; pathOffset: { x: number } }
    const armOnPage = () => (shape.path[0]![1] - shape.pathOffset.x + shape.width / 2) * shape.scaleX
    const arm = armOnPage()
    shape.set({ scaleX: shape.scaleX * 3 })
    f.canvas.fire('object:scaling', { target: shape, transform: { corner: 'mr', original: { scaleX: 1, scaleY: 1 } } } as never)
    expect(armOnPage()).toBeCloseTo(arm, 1)
    f.canvas.fire('object:modified', { target: shape })
    expect(shape.scaleX).toBeCloseTo(1, 2)
    expect(armOnPage()).toBeCloseTo(arm, 1)
  })

  it('an arrow drawn by hand nearly level comes out straight; with Ctrl it stays as drawn', () => {
    const f = makeFigure()
    f.setTool('arrow')
    pointer(f).drag([100, 300], [400, 312])
    const [a, b] = (f.canvas.getActiveObject() as Connector).pagePoints()
    expect(b.y).toBeCloseTo(a.y)
    f.setTool('arrow')
    const upper = f.canvas.upperCanvasEl
    upper.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 500, bubbles: true, button: 0, buttons: 1 }))
    for (let step = 1; step <= 5; step++) document.dispatchEvent(new MouseEvent('mousemove', { clientX: 100 + 60 * step, clientY: 500 + 2.4 * step, bubbles: true, buttons: 1, ctrlKey: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 400, clientY: 512, bubbles: true, ctrlKey: true }))
    const [c, d] = (f.canvas.getActiveObject() as Connector).pagePoints()
    expect(d.y - c.y).toBeGreaterThan(5)
  })

  it("an arrow's box handles move its ends, keeping its thickness and the held side, also while dragging", () => {
    const f = makeFigure()
    const arrow = f.addShape({ kind: 'arrow', points: [100, 300, 400, 300], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#1f2937', strokeWidth: 20 }) as Connector
    f.canvas.setActiveObject(arrow)
    const left = arrow.getPointByOrigin('left', 'center').x
    arrow.set({ scaleX: 2 })
    arrow.setPositionByOrigin(arrow.getPointByOrigin('left', 'center').setX(left), 'left', 'center')
    f.canvas.fire('object:scaling', { target: arrow, e: new MouseEvent('mousemove'), transform: { corner: 'mr', originX: 'left', originY: 'center', original: { scaleX: 1, scaleY: 1 } } } as never)
    expect(arrow.scaleX).toBe(1)
    expect(arrow.strokeWidth).toBe(20)
    expect(arrow.getPointByOrigin('left', 'center').x).toBeCloseTo(left)
    const [start, end] = arrow.pagePoints()
    expect(start.x).toBeCloseTo(100)
    expect(end.x).toBeGreaterThan(650)
    expect(end.y).toBeCloseTo(300)
  })

  it('changing Thickness keeps arrows and shapes where they are (BIO-151)', () => {
    const f = makeFigure()
    const arrow = f.addShape({ kind: 'arrow', points: [100, 300, 400, 340], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#1f2937', strokeWidth: 2 }) as Connector
    f.canvas.setActiveObject(arrow)
    f.change({ strokeWidth: 40 })
    const [a, b] = arrow.pagePoints()
    expect([a.x, a.y, b.x, b.y].map(Math.round)).toEqual([100, 300, 400, 340])

    const box = addBox(f)
    const other = f.addShape({ kind: 'rectangle', left: 500, top: 100, width: 80, height: 80, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1.5 })
    const centers = () => [box, other].flatMap((shape) => [shape.getCenterPoint().x, shape.getCenterPoint().y])
    const before = centers()
    const expectUnmoved = () => centers().forEach((value, i) => expect(value).toBeCloseTo(before[i]!))
    f.canvas.setActiveObject(box)
    f.change({ strokeWidth: 30 })
    expectUnmoved()
    f.canvas.setActiveObject(new ActiveSelection([box, other], { canvas: f.canvas }))
    f.change({ strokeWidth: 50 })
    expectUnmoved()
    f.group()
    f.change({ strokeWidth: 4 })
    expectUnmoved()
  })

  it('a level arrow has no top and bottom handles; a slanting one has all four sides', () => {
    const f = makeFigure()
    const level = f.addShape({ kind: 'arrow', points: [100, 300, 400, 300], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#1f2937', strokeWidth: 2 }) as Connector
    expect([level.isControlVisible('mt'), level.isControlVisible('ml'), level.isControlVisible('br')]).toEqual([false, true, true])
    const slanting = f.addShape({ kind: 'arrow', points: [100, 300, 400, 500], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#1f2937', strokeWidth: 2 }) as Connector
    expect([slanting.isControlVisible('mt'), slanting.isControlVisible('ml')]).toEqual([true, true])
  })

  it('an arrow preset sets the color and outline in one step', async () => {
    const f = makeFigure()
    const arrow = f.addShape({ kind: 'arrow', points: [100, 300, 500, 300], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#1f2937', strokeWidth: 40 }) as Connector
    f.canvas.setActiveObject(arrow)
    f.setArrowStyle({ color: '#d55e00', outline: '#8a3d00' })
    expect(arrow).toMatchObject({ stroke: '#d55e00', outline: '#8a3d00', outlineWidth: 4 })
    f.undo()
    await settle()
    const back = f.canvas.getObjects()[0] as Connector
    expect([back.stroke, back.outline]).toEqual(['#1f2937', undefined])
  })

  it("sets a selected arrow's outline, shows it, undoes the color and the width drag as one step each, and saves it", async () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    const arrow = f.addShape({ kind: 'arrow', points: [100, 300, 500, 300], look: { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' }, stroke: '#e11d48', strokeWidth: 20 }) as FabricObject & { outline?: string; outlineWidth?: number }
    f.canvas.setActiveObject(arrow)
    const height = arrow.height
    f.setArrowStyle({ outline: '#1f2937' })
    expect(state?.selection?.arrowStyle).toEqual({ outline: '#1f2937', outlineWidth: 2 })
    expect(arrow.height).toBeGreaterThanOrEqual(height + 4)
    f.setArrowStyle({ outlineWidth: 3 })
    f.setArrowStyle({ outlineWidth: 4 })
    const saved = f.canvas.getObjects()[0]!.toObject() as { outline?: string; outlineWidth?: number }
    expect(saved).toMatchObject({ outline: '#1f2937', outlineWidth: 4 })
    f.undo()
    await settle()
    expect((f.canvas.getObjects()[0] as typeof arrow).outlineWidth).toBe(2)
    f.undo()
    await settle()
    expect((f.canvas.getObjects()[0] as typeof arrow).outline).toBeUndefined()
  })

  it('a click between the brackets of a double bracket picks what is behind it, not the bracket', () => {
    const f = makeFigure()
    const behind = addBox(f)
    f.setDrawChoice({ shape: 'double-brace' })
    f.setTool('shape')
    const middle = behind.getCenterPoint()
    pointer(f).drag([middle.x - 120, middle.y - 60], [middle.x + 120, middle.y + 60])
    const brackets = f.canvas.getActiveObject()!
    f.setTool('select')
    f.canvas.discardActiveObject()
    pointer(f).click(middle.x, middle.y)
    expect(f.canvas.getActiveObject()).toBe(behind)
    f.canvas.discardActiveObject()
    const left = brackets.getBoundingRect().left
    pointer(f).click(left + 2, middle.y)
    expect(f.canvas.getActiveObject()).toBe(brackets)
  })

  it('a click in the empty area between a selected double bracket starts typing inside it', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'double-brace' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    const brackets = f.canvas.getActiveObject()!
    f.setTool('select')
    f.canvas.setActiveObject(brackets)
    const [topLeft, , bottomRight] = bracketTextArea(brackets)!.corners
    pointer(f).click((topLeft!.x + bottomRight!.x) / 2, (topLeft!.y + bottomRight!.y) / 2)
    const box = f.canvas.getActiveObject() as IText
    expect(box).toBeInstanceOf(IText)
    expect(box.isEditing).toBe(true)
    box.insertChars('IgG', undefined, 0)
    box.fire('changed')
    f.finishTyping()
    expect(labelOf(brackets)?.text).toBe('IgG')
    const [a, , c] = labelCorners(brackets)!
    expect((a!.x + c!.x) / 2).toBeCloseTo(brackets.getCenterPoint().x)
  })

  it('switching a double bracket between square and curly keeps it double', () => {
    const f = makeFigure()
    f.setDrawChoice({ shape: 'double-brace' })
    f.setTool('shape')
    pointer(f).click(300, 300)
    f.setBracketStyle('double-bracket')
    expect((f.canvas.getActiveObject() as Shaped).shapeKind).toBe('double-bracket')
    f.setBracketStyle('brace')
    expect((f.canvas.getActiveObject() as Shaped).shapeKind).toBe('double-bracket')
  })

  it('lists the colors used on the page, most used first', () => {
    const f = makeFigure()
    addBox(f)
    f.addShape({ kind: 'rectangle', left: 400, top: 100, width: 50, height: 50, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 1 })
    expect(f.usedColors()).toEqual(['#dbeafe', '#1f2937', '#2563eb'])
  })
})

type Shaped = FabricObject & { shapeKind?: string; cornerRadius?: number; figureId?: string }

describe('switching shapes and rounding corners', () => {
  it('a rectangle switched to a rounded one keeps its middle, size, colors and id, and undo brings it back', async () => {
    const f = makeFigure()
    const box = addBox(f) as Shaped
    const center = box.getCenterPoint()
    f.setShapeKind('rounded')
    const rounded = f.canvas.getActiveObject() as Shaped
    expect(rounded.shapeKind).toBe('rounded')
    expect(rounded.cornerRadius).toBeGreaterThan(0)
    expect(rounded.getCenterPoint().x).toBeCloseTo(center.x)
    expect(rounded.getCenterPoint().y).toBeCloseTo(center.y)
    expect(rounded.width * rounded.scaleX).toBeCloseTo(200)
    expect(rounded.height * rounded.scaleY).toBeCloseTo(100)
    expect(rounded.fill).toBe('#dbeafe')
    expect(rounded.figureId).toBe(box.figureId)
    expect(f.canvas.getObjects()).toHaveLength(1)
    f.undo()
    await settle()
    expect((f.canvas.getObjects()[0] as Shaped).shapeKind).toBeUndefined()
  })

  it('rounds the corners of a rectangle from the rectangle tool, and the panel shows how round', () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    addBox(f)
    f.setCornerRadius(12)
    const shape = f.canvas.getActiveObject() as Shaped
    expect(shape.cornerRadius).toBe(12)
    expect(shape.width * shape.scaleX).toBeCloseTo(200)
    expect(state?.selection?.cornerRadius).toBe(12)
    expect(state?.selection?.shapeKind).toBe('rectangle')
  })

  it('a resized shape with round corners is drawn again at its new size, so the corners are not stretched', () => {
    const f = makeFigure()
    addBox(f)
    f.setCornerRadius(12)
    const shape = f.canvas.getActiveObject() as Shaped
    shape.set({ scaleX: shape.scaleX * 3 })
    f.canvas.fire('object:modified', { target: shape })
    expect(shape.width * shape.scaleX).toBeCloseTo(600)
    expect(shape.scaleX).toBeCloseTo(1, 2)
  })

  it('a shape switched to a circle becomes round and keeps round: no side handles', () => {
    const f = makeFigure()
    addBox(f)
    f.setShapeKind('circle')
    const circle = f.canvas.getActiveObject() as Shaped
    expect(circle.width * circle.scaleX).toBeCloseTo(circle.height * circle.scaleY)
    expect(circle.isControlVisible('ml')).toBe(false)
    expect(circle.isControlVisible('br')).toBe(true)
  })

  it('a closed shape does not switch into an open one such as a bracket', () => {
    const f = makeFigure()
    addBox(f)
    f.setShapeKind('bracket')
    expect((f.canvas.getActiveObject() as Shaped).shapeKind).toBeUndefined()
  })
})

describe('placing icons', () => {
  const svg = (width: number, height: number) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect x="0" y="0" width="${width}" height="${height}" fill="#345544"/></svg>`

  it('a wide icon and a tall icon get the same area, so neither comes out much bigger', async () => {
    const figure = makeFigure()
    await figure.addSvg(svg(124, 53), 'Wide')
    await figure.addSvg(svg(60, 90), 'Tall')
    const [wide, tall] = figure.canvas.getObjects()
    const area = (object: FabricObject) => object.getScaledWidth() * object.getScaledHeight()
    expect(area(tall!) / area(wide!)).toBeCloseTo(1, 1)
    expect(wide!.getScaledWidth()).toBeCloseTo(113, -1)
    expect(tall!.getScaledHeight()).toBeLessThan(wide!.getScaledWidth())
  })

  it('a recolored icon gets every one of its own colors back from the library, in one undo step', async () => {
    const figure = makeFigure()
    const original = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="60" height="40" fill="#35333b"/><rect x="60" width="20" height="20" fill="#bc918f"/><circle cx="100" cy="20" r="10" fill="none" stroke="#161418"/></svg>`
    await figure.addSvg(original, 'Mouse', undefined, 74, 'animals/test-mouse')
    figure.canvas.setActiveObject(figure.canvas.getObjects()[0]!)
    const colors = () => (figure.canvas.getObjects()[0] as Group).getObjects().map((part) => [part.fill, part.stroke] as unknown as (string | null)[])
    const before = colors()
    figure.change({ fill: '#d9363e' })
    expect(colors()).not.toEqual(before)
    await figure.resetIconColors((id) => (id === 'animals/test-mouse' ? original : undefined))
    expect(colors()).toEqual(before)
    figure.undo()
    await settle()
    expect(colors()).not.toEqual(before)
  })

  it('grayscale draws an icon in gray, and RGB brings back exactly its colors, each one undo step', async () => {
    const figure = makeFigure()
    const original = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="60" height="40" fill="#8fc6cc"/><rect x="60" width="20" height="20" fill="#cce7ea"/><circle cx="100" cy="20" r="10" fill="none" stroke="#489098"/></svg>`
    await figure.addSvg(original, 'Antibody')
    figure.canvas.setActiveObject(figure.canvas.getObjects()[0]!)
    let state: CanvasState | undefined
    figure.subscribe((next) => (state = next))
    const colors = () => (figure.canvas.getObjects()[0] as Group).getObjects().flatMap((part) => [part.fill, part.stroke].filter((paint): paint is string => typeof paint === 'string' && paint.startsWith('#')))
    const before = colors()
    figure.setIconColorMode('gray')
    expect(state?.selection?.colorMode).toBe('gray')
    for (const gray of colors()) expect(gray.slice(1, 3).repeat(3)).toBe(gray.slice(1))
    const [main, light] = colors()
    expect(parseInt(light!.slice(1, 3), 16)).toBeGreaterThan(parseInt(main!.slice(1, 3), 16))
    expect(state?.selection?.fill).toBe('#8fc6cc')
    figure.setIconColorMode('rgb')
    expect(colors()).toEqual(before)
    figure.undo()
    await settle()
    expect(colors()).not.toEqual(before)
    figure.undo()
    await settle()
    expect(colors()).toEqual(before)
  })

  it('a new color picked in grayscale is the color the icon gets back in color', async () => {
    const figure = makeFigure()
    await figure.addSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="60" height="40" fill="#8fc6cc"/><rect x="70" width="20" height="20" fill="#8fc6cc"/></svg>`, 'Antibody')
    figure.canvas.setActiveObject(figure.canvas.getObjects()[0]!)
    const fill = () => (figure.canvas.getObjects()[0] as Group).getObjects()[0]!.fill
    figure.setIconColorMode('gray')
    figure.change({ fill: '#ff0000' })
    expect(fill()).not.toBe('#ff0000')
    figure.setIconColorMode('rgb')
    expect(fill()).toBe('#ff0000')
  })

  it.runIf(libraryIcons.length > 0)('a library icon can find its own SVG again by its id', async () => {
    expect(await loadIconSvg('animals/mouse-side-black')).toContain('<svg')
  })

  describe('swapping a molecule for its version with letters', () => {
    const plain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M20 20L100 100" stroke="#262b31" stroke-width="4"/><circle cx="100" cy="100" r="8" fill="#0072b2"/></svg>`
    const lettered = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M20 20L100 100" stroke="#262b31" stroke-width="4"/><circle cx="100" cy="100" r="8" fill="#0072b2"/><path d="M97 104V96L103 104V96" stroke="#ffffff"/></svg>`
    const library = (id: string) =>
      id === 'm/test' ? { svg: plain, name: 'Test, skeletal' } : id === 'm/test-letters' ? { svg: lettered, name: 'Test, skeletal, with letters' } : undefined
    const place = async () => {
      const figure = makeFigure()
      await figure.addSvg(plain, 'Test, skeletal', { x: 300, y: 200 }, 74, 'm/test')
      const icon = figure.canvas.getObjects()[0]!
      icon.set({ angle: 30, opacity: 0.6 })
      figure.canvas.setActiveObject(icon)
      return figure
    }

    it('keeps its place, scale, turn and opacity, takes the new name, and stays selected', async () => {
      const figure = await place()
      const before = figure.canvas.getObjects()[0]!
      const center = before.getCenterPoint()
      await figure.swapIcon('m/test-letters', library)
      const after = figure.canvas.getObjects()[0]! as FabricObject & { iconId?: string; name?: string }
      expect(figure.canvas.getObjects()).toHaveLength(1)
      expect(after.iconId).toBe('m/test-letters')
      expect(after.name).toBe('Test, skeletal, with letters')
      expect(after.getCenterPoint().x).toBeCloseTo(center.x)
      expect(after.getCenterPoint().y).toBeCloseTo(center.y)
      expect(after.scaleX).toBeCloseTo(before.scaleX)
      expect(after.angle).toBe(30)
      expect(after.opacity).toBe(0.6)
      expect(figure.canvas.getActiveObject()).toBe(after)
    })

    it('keeps a picked color and the color mode', async () => {
      const figure = await place()
      figure.change({ fill: '#cc79a7' })
      figure.setIconColorMode('gray')
      let state: CanvasState | undefined
      figure.subscribe((next) => (state = next))
      await figure.swapIcon('m/test-letters', library)
      expect(state?.selection?.colorMode).toBe('gray')
      figure.setIconColorMode('rgb')
      expect(state?.selection?.fill).toBe('#cc79a7')
    })

    it('is one undo step', async () => {
      const figure = await place()
      await figure.swapIcon('m/test-letters', library)
      figure.undo()
      await settle()
      expect((figure.canvas.getObjects()[0] as FabricObject & { iconId?: string }).iconId).toBe('m/test')
    })

    it('the selection tells the panel which library icon it is', async () => {
      const figure = await place()
      let state: CanvasState | undefined
      figure.subscribe((next) => (state = next))
      figure.canvas.discardActiveObject()
      figure.canvas.setActiveObject(figure.canvas.getObjects()[0]!)
      figure.canvas.fire('selection:created', { selected: [figure.canvas.getObjects()[0]!] })
      expect(state?.selection?.iconId).toBe('m/test')
    })
  })
})

describe('pencil styles of an icon', () => {
  const clean = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="40" fill="#0072b2"/><circle cx="64" cy="64" r="12" fill="#004c78"/></svg>`
  const graphite = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M24 64L64 24L104 64L64 104Z" fill="#ffffff"/><path d="M24 64L104 64" fill="none" stroke="#3b3b3d"/><path d="M64 24L64 104" fill="none" stroke="#2b2b2d"/></svg>`
  const scribble = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><path d="M24 64L64 24L104 64L64 104Z" fill="#ffffff"/><path d="M30 60L98 60" fill="none" stroke="#0072b2"/><path d="M30 70L98 70" fill="none" stroke="#4d9bd0"/><path d="M24 64L64 24L104 64" fill="none" stroke="#262628"/></svg>`
  const svgs: Record<string, string> = { 'c/cell-flat': clean, 'c/cell-flat-pencil-graphite': graphite, 'c/cell-flat-pencil-scribble': scribble }
  const library = (id: string) => (svgs[id] ? { svg: svgs[id], name: id } : undefined)
  const place = async (id: string) => {
    const figure = makeFigure()
    await figure.addSvg(svgs[id]!, id, { x: 300, y: 200 }, 74, id)
    const icon = figure.canvas.getObjects()[0]!
    icon.set({ angle: 15, opacity: 0.7 })
    figure.canvas.setActiveObject(icon)
    return figure
  }
  const paints = (figure: FigureCanvas) =>
    (figure.canvas.getObjects()[0] as Group).getObjects().map((part) => [part.fill, part.stroke].find((paint) => typeof paint === 'string' && paint !== 'none' && paint !== '') as string)

  it('a style swaps the icon in place, as one undo step', async () => {
    const figure = await place('c/cell-flat')
    const center = figure.canvas.getObjects()[0]!.getCenterPoint()
    await figure.swapIcon('c/cell-flat-pencil-graphite', library)
    const after = figure.canvas.getObjects()[0]! as FabricObject & { iconId?: string }
    expect(figure.canvas.getObjects()).toHaveLength(1)
    expect(after.iconId).toBe('c/cell-flat-pencil-graphite')
    expect(after.getCenterPoint().x).toBeCloseTo(center.x)
    expect(after.getCenterPoint().y).toBeCloseTo(center.y)
    expect([after.angle, after.opacity]).toEqual([15, 0.7])
    figure.undo()
    await settle()
    expect((figure.canvas.getObjects()[0] as FabricObject & { iconId?: string }).iconId).toBe('c/cell-flat')
  })

  it('a new color replaces the one pencil color of a Graphite icon and leaves the paper white', async () => {
    const figure = await place('c/cell-flat-pencil-graphite')
    figure.change({ fill: '#cc79a7' })
    expect(paints(figure).map((paint) => paint.toLowerCase())).toEqual(['#ffffff', '#cc79a7', '#cc79a7'])
  })

  it('a new color tints a Scribble icon but keeps its dark outline and paper', async () => {
    const figure = await place('c/cell-flat-pencil-scribble')
    let state: CanvasState | undefined
    figure.subscribe((next) => (state = next))
    figure.change({ fill: '#cc79a7' })
    const [paper, main, light, outline] = paints(figure).map((paint) => paint.toLowerCase())
    expect([paper, outline]).toEqual(['#ffffff', '#262628'])
    expect(main).toBe('#cc79a7')
    expect(light).not.toBe('#4d9bd0')
    expect(state?.selection?.fill?.toLowerCase()).toBe('#cc79a7')
  })
})

describe('changing the page size', () => {
  const square = () => new Rect({ left: 100, top: 80, width: 200, height: 160, strokeWidth: 0 })
  const place = async (f: FigureCanvas) => {
    f.canvas.add(square())
    await f.replaceWith(f.serialize())
  }
  const boxOf = (f: FigureCanvas) => f.canvas.getObjects()[0]!.getBoundingRect()
  const loaded = (f: FigureCanvas) => vi.waitFor(() => expect(f.loading).toBe(false))

  it('scales everything to fit a page of another shape and keeps it centered', async () => {
    const f = makeFigure()
    const rect = new Rect({ left: 0, top: 0, width: 1000, height: 800, strokeWidth: 0 })
    f.canvas.add(rect)
    await f.resizePage({ width: 500, height: 500 })
    const box = rect.getBoundingRect()
    expect(f.page).toEqual({ width: 500, height: 500 })
    expect(box.width).toBeCloseTo(500)
    expect(box.height).toBeCloseTo(400)
    expect(box.left).toBeCloseTo(0)
    expect(box.top).toBeCloseTo(50)
  })

  it('is one Undo step, keeping the steps before it (bug: it wiped Undo)', async () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    addText(f)
    await f.resizePage({ width: 500, height: 400 })
    const stepped = vi.fn()
    f.onPageStep = stepped
    f.undo()
    await loaded(f)
    expect(f.page).toEqual({ width: 1000, height: 800 })
    expect(stepped).toHaveBeenCalledWith({ from: { width: 1000, height: 800 }, to: { width: 500, height: 400 } }, 'undo')
    expect(f.canvas.getObjects()).toHaveLength(1)
    expect(state?.canUndo).toBe(true)
    f.undo()
    await loaded(f)
    expect(f.canvas.getObjects()).toHaveLength(0)
    f.redo()
    await loaded(f)
    f.redo()
    await loaded(f)
    expect(f.page).toEqual({ width: 500, height: 400 })
  })

  it('puts everything back exactly when the size changes back (bug: it shrank each time)', async () => {
    const f = makeFigure()
    const [double, single] = [{ width: 658, height: 454 }, { width: 321, height: 227 }]
    await f.resizePage(double)
    await place(f)
    const before = boxOf(f)
    for (let i = 0; i < 2; i++) {
      await f.resizePage(single)
      await f.resizePage(double)
    }
    expect(boxOf(f).width).toBeCloseTo(before.width, 5)
    expect(boxOf(f).left).toBeCloseTo(before.left, 5)
    expect(boxOf(f).top).toBeCloseTo(before.top, 5)
    await f.resizePage(single)
    f.selectAll()
    f.change({ opacity: 0.5 })
    await f.resizePage(double)
    expect(boxOf(f).width).toBeCloseTo(before.width, 1)
    expect(boxOf(f).left).toBeCloseTo(before.left, 1)
  })

  it('does not wear down through a very different shape and back', async () => {
    const f = makeFigure()
    await place(f)
    const before = boxOf(f)
    await f.resizePage({ width: 1000, height: 400 })
    await f.resizePage({ width: 600, height: 400 })
    await f.resizePage({ width: 1000, height: 800 })
    expect(boxOf(f).width).toBeCloseTo(before.width, 5)
    expect(boxOf(f).top).toBeCloseTo(before.top, 5)
  })
})

describe('placing a chart with a click', () => {
  it('puts it in the middle of the page wherever the click was, sized to the page (bug: it hung off the edge)', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(950, 750)
    const chart = f.canvas.getObjects().find((object) => object instanceof ChartObject)
    expect(chart).toBeDefined()
    const box = chart!.getBoundingRect()
    expect(box.left + box.width / 2).toBeCloseTo(500, 0)
    expect(box.top + box.height / 2).toBeCloseTo(400, 0)
    expect(box.left).toBeGreaterThanOrEqual(0)
    expect(box.left + box.width).toBeLessThanOrEqual(1000)
  })

  it('fills the page margins on an empty page, and starts at half the page width once something is there', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    const charts = () => f.canvas.getObjects().filter((object) => object instanceof ChartObject)
    f.setTool('chart')
    pointer(f).click(500, 400)
    const first = charts()[0]!.getBoundingRect()
    const margin = (4 * 96) / 25.4
    expect(first.width).toBeCloseTo(1000 - 2 * margin, 0)
    expect(first.height).toBeCloseTo(800 - 2 * margin, 0)
    f.setTool('chart')
    pointer(f).click(2, 2)
    const second = charts()[1]!.getBoundingRect()
    expect(second.width).toBeCloseTo(Math.min(320, 1000 / 2), 0)
    expect(second.width / second.height).toBeCloseTo(first.width / first.height, 2)
  })
})

describe('a chart grows to fit its brackets', () => {
  const crowd = Array.from({ length: 8 }, (_, i) => ({ name: `${i}`, values: [i * 10, i * 10 + 0.1, i * 10 - 0.1, i * 10 + 0.2] }))

  it('grows downward when a test needs room, within the page, in one undo step', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(500, 400)
    const chart = f.canvas.getObjects().find((object) => object instanceof ChartObject)!
    f.updateChart((c) => ({ ...c, groups: crowd, width: 320, height: 240 }))
    const before = chart.getBoundingRect()
    const grewFrom = f.updateChart((c) => ({ ...c, test: 'anova' }), true, undefined, true)
    const after = chart.getBoundingRect()
    expect(grewFrom).toBeCloseTo(before.height, 0)
    expect(after.height).toBeGreaterThan(before.height)
    expect(after.top).toBeGreaterThanOrEqual(-0.5)
    expect(after.top + after.height).toBeLessThanOrEqual(800 + 0.5)
    if (after.top < before.top - 0.5) expect(after.top + after.height).toBeCloseTo(800, 0)
    f.undo()
    await vi.waitFor(() => expect(f.canvas.getObjects().find((object): object is InstanceType<typeof ChartObject> => object instanceof ChartObject)?.chart.test).toBe('none'))
    const undone = f.canvas.getObjects().find((object) => object instanceof ChartObject)!
    expect(undone.chart.test).toBe('none')
    expect(undone.getBoundingRect().height).toBeCloseTo(before.height, 0)
  })

  it('shrinks back to its own height and spot when the brackets need less room, unless resized by hand since', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(500, 400)
    const chart = f.canvas.getObjects().find((object) => object instanceof ChartObject)!
    f.updateChart((c) => ({ ...c, groups: crowd, width: 320, height: 240 }))
    const own = chart.getBoundingRect()
    f.updateChart((c) => ({ ...c, test: 'anova' }), true, undefined, true)
    expect(chart.getBoundingRect().height).toBeGreaterThan(own.height)
    f.updateChart((c) => ({ ...c, test: 'none' }), true, undefined, true)
    expect(chart.getBoundingRect().height).toBeCloseTo(own.height, 0)
    expect(chart.getBoundingRect().top).toBeCloseTo(own.top, 0)
    expect(chart.chart.grown).toBeUndefined()
    f.updateChart((c) => ({ ...c, test: 'anova' }), true, undefined, true)
    chart.set({ scaleY: 1.05 })
    chart.bakeScale()
    const resized = chart.getBoundingRect().height
    f.updateChart((c) => ({ ...c, test: 'none' }), true, undefined, true)
    expect(chart.getBoundingRect().height).toBeCloseTo(resized, 0)
  })

  it('leaves the size alone without fit, or when the brackets already fit', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(500, 400)
    const chart = f.canvas.getObjects().find((object) => object instanceof ChartObject)!
    f.updateChart((c) => ({ ...c, groups: crowd }))
    const height = chart.getBoundingRect().height
    expect(f.updateChart((c) => ({ ...c, test: 'anova' }))).toBeUndefined()
    expect(chart.getBoundingRect().height).toBeCloseTo(height, 0)
    f.updateChart((c) => ({ ...c, test: 'none', groups: crowd.slice(0, 3) }))
    expect(f.updateChart((c) => ({ ...c, test: 'anova' }), true, undefined, true)).toBeUndefined()
  })
})

describe('placing with the Place button', () => {
  it('puts shapes in the middle of the page, bigger by the place scale (bug: phones placed them low)', () => {
    const f = makeFigure()
    const centerOf = () => {
      const box = f.canvas.getActiveObject()!.getBoundingRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width }
    }
    f.placeWithTool('rectangle')
    const plain = centerOf()
    f.placeScale = 1.5
    for (const tool of ['rectangle', 'ellipse'] as const) {
      expect(f.placeWithTool(tool)).toBe(true)
      const placed = centerOf()
      expect(Math.abs(placed.x - 500)).toBeLessThan(2)
      expect(Math.abs(placed.y - 400)).toBeLessThan(2)
      if (tool === 'rectangle') expect(placed.width / plain.width).toBeCloseTo(1.5, 1)
    }
  })
})

describe('snapping while resizing', () => {
  it('snaps a side handle drag to the middle of the page (bug: only moving snapped)', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    const left = box.getBoundingRect().left
    const mouse = pointer(f)
    mouse.press(301, 151)
    mouse.move(400, 151)
    mouse.move(497, 151)
    const rect = box.getBoundingRect()
    expect(rect.left + rect.width).toBeCloseTo(500, 1)
    expect(rect.left).toBeCloseTo(left, 1)
    mouse.release(497, 151)
  })

  it('does not snap a resize while Ctrl is held', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    const upper = f.canvas.upperCanvasEl
    upper.dispatchEvent(new MouseEvent('mousedown', { clientX: 301, clientY: 151, bubbles: true, button: 0, buttons: 1 }))
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 497, clientY: 151, bubbles: true, buttons: 1, ctrlKey: true }))
    expect(box.getBoundingRect().left + box.getBoundingRect().width).not.toBeCloseTo(500, 1)
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 497, clientY: 151, bubbles: true, ctrlKey: true }))
  })

  it('snaps a dragged edge to the 4 mm margin inside the page edge', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    const mouse = pointer(f)
    mouse.press(301, 151)
    mouse.move(700, 151)
    mouse.move(982, 151)
    const rect = box.getBoundingRect()
    expect(rect.left + rect.width).toBeCloseTo(1000 - (4 * 96) / 25.4, 1)
    mouse.release(982, 151)
  })
})

describe('Alt + drag copies (BIO-145)', () => {
  async function dragBox(f: FigureCanvas, dx: number, keys: { altKey?: boolean; ctrlKey?: boolean }, release = true) {
    const upper = f.canvas.upperCanvasEl
    const send = (type: string, x: number, target: EventTarget) =>
      target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: 150, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, ...keys }))
    send('mousedown', 200, upper)
    await new Promise((resolve) => setTimeout(resolve, 20))
    for (let step = 1; step <= 3; step++) send('mousemove', 200 + (dx * step) / 3, document)
    if (release) send('mouseup', 200 + dx, document)
  }
  const boxes = (f: FigureCanvas) => f.canvas.getObjects().filter((object) => object instanceof Rect)

  it('leaves the original where it was and drags a copy, mid-drag and after the drop', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    await dragBox(f, 150, { altKey: true }, false)
    expect(boxes(f)).toHaveLength(2)
    expect(box.left).toBeCloseTo(100, 1)
    const copy = boxes(f).find((object) => object !== box)!
    expect(copy.left).toBeCloseTo(250, 0)
    expect(f.canvas.getActiveObject()).toBe(copy)
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 350, clientY: 150, bubbles: true, altKey: true }))
    expect(box.left).toBeCloseTo(100, 1)
    expect(copy.left).toBeCloseTo(250, 0)
    expect(f.canvas.getObjects().indexOf(copy)).toBeGreaterThan(f.canvas.getObjects().indexOf(box))
    expect(f.canvas.getActiveObject()).toBe(copy)
  })

  it('is one undo step: the copy goes, the original stays, and redo brings the copy back where it was dropped', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    await dragBox(f, 150, { altKey: true })
    expect(boxes(f)).toHaveLength(2)
    f.undo()
    await settle()
    expect(boxes(f)).toHaveLength(1)
    expect(boxes(f)[0]!.left).toBeCloseTo(100, 1)
    f.redo()
    await settle()
    expect(boxes(f)).toHaveLength(2)
    expect(boxes(f).map((object) => Math.round(object.left)).sort()).toEqual([100, 250])
  })

  it('makes no copy without Alt, or when Alt is held on a press that never moves', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    await dragBox(f, 150, {})
    expect(boxes(f)).toHaveLength(1)
    expect(box.left).toBeCloseTo(250, 0)
    const upper = f.canvas.upperCanvasEl
    upper.dispatchEvent(new MouseEvent('mousedown', { clientX: 350, clientY: 150, bubbles: true, button: 0, buttons: 1, altKey: true }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 350, clientY: 150, bubbles: true, altKey: true }))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(boxes(f)).toHaveLength(1)
    expect(f.canvas.getActiveObject()).toBe(box)
  })

  it('Ctrl turns snapping off and Alt leaves it on while dragging', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    await dragBox(f, 297, { ctrlKey: true })
    expect(Math.abs(box.getCenterPoint().x - 500)).toBeGreaterThan(1)
    f.undo()
    await settle()
    f.canvas.setActiveObject(boxes(f)[0]!)
    f.canvas.renderAll()
    await dragBox(f, 297, { altKey: true })
    const copy = boxes(f).find((object) => object.getCenterPoint().x > 400)!
    expect(copy.getCenterPoint().x).toBeCloseTo(500, 0)
  })
})

describe('more editor shortcuts (BIO-145)', () => {
  const move = (x: number, y: number, keys: { shiftKey?: boolean } = {}) =>
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true, button: 0, buttons: 1, ...keys }))

  it('Shift keeps a move straight along the axis it went further on, read on every move', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    f.canvas.upperCanvasEl.dispatchEvent(new MouseEvent('mousedown', { clientX: 200, clientY: 150, bubbles: true, button: 0, buttons: 1 }))
    move(260, 170)
    move(330, 180, { shiftKey: true })
    expect(box.left).toBeCloseTo(230, 0)
    expect(box.top).toBeCloseTo(100, 0)
    move(230, 330, { shiftKey: true })
    expect(box.left).toBeCloseTo(100, 0)
    expect(box.top).toBeCloseTo(280, 0)
    move(330, 340)
    expect(box.left).toBeCloseTo(230, 0)
    expect(box.top).toBeCloseTo(290, 0)
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 330, clientY: 340, bubbles: true }))
  })

  it('Shift also keeps an Alt-drag copy straight, and snapping never pushes it off its line', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    f.canvas.upperCanvasEl.dispatchEvent(new MouseEvent('mousedown', { clientX: 200, clientY: 150, bubbles: true, button: 0, buttons: 1, altKey: true }))
    await settle()
    move(497, 153, { shiftKey: true })
    const copy = f.canvas.getActiveObject() as FabricObject
    expect(copy).not.toBe(box)
    expect(copy.top).toBeCloseTo(100, 0)
    expect(copy.getCenterPoint().x).toBeCloseTo(500, 0)
    expect(box.left).toBeCloseTo(100, 0)
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 497, clientY: 153, bubbles: true }))
  })

  it('Paste in place puts the copy exactly where the original is, as one undo step; plain paste still moves it along', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    await f.copy()
    await f.paste()
    await f.pasteInPlace()
    const objects = f.canvas.getObjects()
    expect(objects).toHaveLength(3)
    expect(objects[1]!.left).toBeGreaterThan(box.left)
    expect(objects[2]!.left).toBeCloseTo(box.left, 1)
    expect(objects[2]!.top).toBeCloseTo(box.top, 1)
    f.undo()
    await settle()
    expect(f.canvas.getObjects()).toHaveLength(2)
  })

  it('flips a shape in place, text keeps reading forwards, and undo puts it back', async () => {
    const f = makeFigure()
    const box = addBox(f)
    const text = addText(f)
    f.canvas.setActiveObject(box)
    f.flip('horizontal')
    expect(box.flipX).toBe(true)
    expect(box.left).toBeCloseTo(100, 1)
    f.canvas.setActiveObject(text)
    const at = text.left
    f.flip('vertical')
    expect(text.flipY).toBe(false)
    expect(text.left).toBeCloseTo(at, 1)
    f.undo()
    await settle()
    f.undo()
    await settle()
    expect(f.canvas.getObjects()[0]!.flipX).toBe(false)
  })

  it('flipping two objects mirrors their places about the selection middle, in one undo step', async () => {
    const f = makeFigure()
    const a = f.addShape({ kind: 'rectangle', left: 100, top: 100, width: 100, height: 50, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1.5 })
    const b = f.addShape({ kind: 'rectangle', left: 400, top: 300, width: 100, height: 50, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1.5 })
    f.selectAll()
    f.flip('horizontal')
    expect(a.getBoundingRect().left).toBeCloseTo(400, 0)
    expect(b.getBoundingRect().left).toBeCloseTo(100, 0)
    expect(a.getBoundingRect().top).toBeCloseTo(100, 0)
    f.undo()
    await settle()
    const [first, second] = f.canvas.getObjects()
    expect(first!.getBoundingRect().left).toBeCloseTo(100, 0)
    expect(second!.getBoundingRect().left).toBeCloseTo(400, 0)
  })

  it('zooms to the selection, centered with a margin, and does nothing with nothing selected', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.discardActiveObject()
    expect(f.zoomToSelection({ width: 600, height: 400 })).toBeUndefined()
    f.canvas.setActiveObject(box)
    const center = f.zoomToSelection({ width: 600, height: 400 }, 50)
    expect(f.zoom).toBeCloseTo(2.4, 0)
    expect(center?.x).toBeCloseTo(200, -1)
    expect(center?.y).toBeCloseTo(150, -1)
  })
})

describe('rotating', () => {
  function turnBy(f: FigureCanvas, turn: number, shiftKey: boolean) {
    const upper = f.canvas.upperCanvasEl
    const from = { x: 312, y: 212 }
    const radius = Math.hypot(from.x - 200, from.y - 150)
    const start = Math.atan2(from.y - 150, from.x - 200)
    const at = (deg: number) => ({ x: 200 + radius * Math.cos(start + (deg * Math.PI) / 180), y: 150 + radius * Math.sin(start + (deg * Math.PI) / 180) })
    const send = (type: string, p: { x: number; y: number }, target: EventTarget) =>
      target.dispatchEvent(new MouseEvent(type, { clientX: p.x, clientY: p.y, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, shiftKey }))
    send('mousedown', from, upper)
    send('mousemove', at(turn / 2), document)
    send('mousemove', at(turn), document)
    const shownWhileTurning = f.canvas.wrapperEl.querySelector('[role="status"]')?.textContent
    send('mouseup', at(turn), document)
    return shownWhileTurning
  }

  it('turns freely away from the 15° steps', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    turnBy(f, 23, false)
    expect(box.angle).toBeCloseTo(23, 0)
  })

  it('clicks onto a 15° step once close to it', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    turnBy(f, 28, false)
    expect(box.angle).toBeCloseTo(30)
  })

  it('shows the angle while turning and hides it once let go', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    expect(turnBy(f, 28, false)).toBe('30°')
    expect((f.canvas.wrapperEl.querySelector('[role="status"]') as HTMLElement).style.display).toBe('none')
  })

  it('the handle above the object snaps the same way (bug: it turned without snapping)', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    const handle = box.oCoords.mtr!
    const radius = Math.hypot(handle.x - 200, handle.y - 150)
    const start = Math.atan2(handle.y - 150, handle.x - 200)
    const at = (deg: number) => ({ clientX: 200 + radius * Math.cos(start + (deg * Math.PI) / 180), clientY: 150 + radius * Math.sin(start + (deg * Math.PI) / 180), bubbles: true, button: 0 })
    f.canvas.upperCanvasEl.dispatchEvent(new MouseEvent('mousedown', { ...at(0), buttons: 1 }))
    document.dispatchEvent(new MouseEvent('mousemove', { ...at(14), buttons: 1 }))
    document.dispatchEvent(new MouseEvent('mousemove', { ...at(28), buttons: 1 }))
    document.dispatchEvent(new MouseEvent('mouseup', at(28)))
    expect(box.angle).toBeCloseTo(30)
  })

  it('does not snap at all while Shift is held, also close to a step', () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    turnBy(f, 28, true)
    expect(box.angle).toBeCloseTo(28, 0)
  })
})

describe('pinching with two fingers (phones)', () => {
  const square = (f: FigureCanvas) => {
    const rect = addBox(f)
    f.canvas.setActiveObject(rect)
    return rect
  }

  it('with nothing selected, a pinch is left to zoom the page', () => {
    const f = makeFigure()
    f.canvas.discardActiveObject()
    expect(f.startPinch(f.selectedObjects())).toBe(false)
  })

  it('resizes the selection around its middle, keeping its proportions, as one undo step', async () => {
    const f = makeFigure()
    const rect = square(f)
    const center = rect.getCenterPoint()
    expect(f.startPinch(f.selectedObjects())).toBe(true)
    f.pinchTo(1.5)
    f.pinchTo(2)
    f.endPinch()
    expect(rect.scaleX).toBeCloseTo(2)
    expect(rect.scaleY).toBeCloseTo(2)
    expect(rect.getCenterPoint().x).toBeCloseTo(center.x)
    expect(rect.getCenterPoint().y).toBeCloseTo(center.y)
    f.undo()
    await settle()
    expect(f.canvas.getObjects()[0]!.scaleX).toBe(1)
  })

  it('brings back a selection the first finger let go of by landing beside it', () => {
    const f = makeFigure()
    const rect = square(f)
    const before = f.selectedObjects()
    f.canvas.discardActiveObject()
    expect(f.startPinch(before)).toBe(true)
    expect(f.canvas.getActiveObject()).toBe(rect)
  })

  it('leaves a locked selection as it is, without zooming', () => {
    const f = makeFigure()
    const rect = square(f)
    f.toggleLock()
    expect(f.startPinch(f.selectedObjects())).toBe(true)
    f.pinchTo(2)
    f.endPinch()
    expect(rect.scaleX).toBe(1)
  })

  it('draws the picture again as a pinch grows it, so it never gets blurry (bug: sharp only after letting go)', () => {
    const f = makeFigure()
    const rect = square(f)
    rect.set({ objectCaching: true })
    f.canvas.renderAll()
    f.startPinch(f.selectedObjects())
    const drawnAt = () => (rect as FabricObject & { zoomX: number }).zoomX
    for (let step = 1; step <= 20; step++) {
      f.pinchTo(1 + step * 0.2)
      f.canvas.renderAll()
      expect(rect.getTotalObjectScaling().x).toBeLessThanOrEqual(drawnAt() * 1.2 + 1e-9)
    }
    const sharp = drawnAt()
    f.pinchTo(2)
    f.canvas.renderAll()
    expect(drawnAt()).toBe(sharp)
    f.endPinch()
  })
})

describe('figures saved with the removed CMYK preview', () => {
  it('open with the icon in its own colors', async () => {
    const f = makeFigure()
    await f.addSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="60" height="40" fill="#ff0000"/><rect x="70" width="20" height="20" fill="#ff0000"/></svg>`, 'Red')
    const saved = JSON.parse(f.serialize()) as { objects: Record<string, unknown>[] }
    const icon = saved.objects[0]!
    icon.colorMode = 'cmyk'
    icon.baseColors = [{ fill: '#ff0000', stroke: null }, { fill: '#ff0000', stroke: null }]
    for (const part of icon.objects as Record<string, unknown>[]) part.fill = '#e01f1f'
    const element = document.createElement('canvas')
    document.body.append(element)
    const reopened = new FigureCanvas(element, { width: 1000, height: 800 }, JSON.stringify(saved))
    await settle()
    const group = reopened.canvas.getObjects()[0] as Group
    expect(group.getObjects().map((part) => part.fill)).toEqual(['#ff0000', '#ff0000'])
    await reopened.dispose()
  })
})

describe('picking table cells', () => {
  function addTable(f: FigureCanvas) {
    f.addTable()
    const table = f.canvas.getActiveObject() as TableObject
    const box = table.getBoundingRect()
    return { table, x: box.left + 8, y: box.top + 8 }
  }

  it('a click on the one picked cell lets go of it, back to the whole table (BIO-82)', () => {
    const f = makeFigure()
    const { table, x, y } = addTable(f)
    const mouse = pointer(f)
    mouse.click(x, y)
    expect(table.cellRange).toEqual({ r0: 0, c0: 0, r1: 0, c1: 0 })
    mouse.click(x, y)
    expect(table.cellRange).toBeUndefined()
    expect(f.canvas.getActiveObject()).toBe(table)
  })

  it('a double-click on a picked cell still starts typing in it', () => {
    const f = makeFigure()
    const { table, x, y } = addTable(f)
    const mouse = pointer(f)
    mouse.click(x, y)
    mouse.doubleClick(x, y)
    expect(table.editingCell).toEqual({ r: 0, c: 0 })
  })

  it('a double-click on a column bar fits that column to its text, as one undo step (BIO-172)', async () => {
    const f = makeFigure()
    const { table } = addTable(f)
    table.setTable(setText(table.table, 1, 0, 'A much longer cell text than the column can hold'))
    f.canvas.renderAll()
    const before = [...table.table.colWidths]
    const bar = table.oCoords.tableColBar0!
    pointer(f).doubleClick(bar.x, bar.y)
    const [first, ...others] = table.table.colWidths
    expect(first).toBeGreaterThan(before[0]!)
    expect(others).toEqual(before.slice(1))
    expect(table.editingCell).toBeUndefined()
    f.undo()
    await settle()
    expect((f.canvas.getObjects()[0] as TableObject).table.colWidths).toEqual(before)
  })
})

describe('editing table cells with a finger (BIO-203)', () => {
  function tapper(f: FigureCanvas) {
    const upper = f.canvas.upperCanvasEl
    return (x: number, y: number, timeStamp: number) => {
      for (const type of ['mousedown', 'mouseup']) {
        const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1 })
        Object.defineProperties(event, { pointerType: { value: 'touch' }, timeStamp: { value: timeStamp } })
        ;(type === 'mousedown' ? upper : document).dispatchEvent(event)
      }
    }
  }
  function placed(f: FigureCanvas) {
    f.addTable()
    f.canvas.renderAll()
    const box = (f.canvas.getActiveObject() as TableObject).getBoundingRect()
    return { x: box.left + 8, y: box.top + 8 }
  }
  const cellText = () => document.querySelector('[aria-label="Cell text"]')

  it('a double tap types in the cell, also when the first tap only picks it', () => {
    const f = makeFigure()
    const { x, y } = placed(f)
    const tap = tapper(f)
    tap(x, y, 1000)
    expect(cellText()).toBeNull()
    tap(x, y, 1200)
    expect(document.activeElement).toBe(cellText())
  })

  it('a double tap works on the cell that is already picked', () => {
    const f = makeFigure()
    const { x, y } = placed(f)
    const tap = tapper(f)
    tap(x, y, 1000)
    tap(x, y, 5000)
    tap(x, y, 5200)
    expect(document.activeElement).toBe(cellText())
  })

  it('two slow taps do not start typing', () => {
    const f = makeFigure()
    const { x, y } = placed(f)
    const tap = tapper(f)
    tap(x, y, 1000)
    tap(x, y, 3000)
    expect(cellText()).toBeNull()
  })
})

describe('editing table cells (BIO-152)', () => {
  const texts = (table: TableObject) => table.table.cells.map((row) => row.map((cell) => cell.text))
  const textBox = () => document.querySelector<HTMLTextAreaElement>('[aria-label="Cell text"]')!
  const key = (name: string) => textBox().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  const type = (value: string) => {
    textBox().value = value
    textBox().dispatchEvent(new Event('input'))
  }
  function typing(f: FigureCanvas) {
    f.addTable()
    const table = f.canvas.getActiveObject() as TableObject
    const box = table.getBoundingRect()
    const mouse = pointer(f)
    mouse.doubleClick(box.left + 8, box.top + 8)
    return { table, mouse, box }
  }

  it('copies, cuts and pastes the picked cells, not the whole table', () => {
    const f = makeFigure()
    const { table } = typing(f)
    type('Gene')
    key('Escape')
    expect(f.copyCells()).toBe('Gene')
    expect(f.cutCells()).toBe('Gene')
    expect(texts(table)[0]?.[0]).toBe('')
    expect(f.canvas.getObjects()).toContain(table)
    expect(f.pasteIntoCells('a\tb\r\nc\td\r\n')).toBe(true)
    expect(texts(table).slice(0, 2).map((row) => row.slice(0, 2))).toEqual([['a', 'b'], ['c', 'd']])
    expect(f.copyCells()).toBe('a\tb\nc\td\n')
    f.tableKey({ key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })
    expect(f.hasPickedCells()).toBe(false)
    expect(f.pasteIntoCells('x')).toBe(false)
  })

  it('lets Ctrl+A and dragging select the text in the cell, which Fabric would cancel', () => {
    const f = makeFigure()
    typing(f)
    const start = new Event('selectstart', { bubbles: true, cancelable: true })
    const heard = vi.fn()
    f.canvas.wrapperEl.addEventListener('selectstart', heard)
    textBox().dispatchEvent(start)
    expect(heard).not.toHaveBeenCalled()
    expect(start.defaultPrevented).toBe(false)
  })

  it('keeps the text box in its cell while a small picture of the page is drawn', () => {
    const f = makeFigure()
    typing(f)
    f.canvas.renderAll()
    const place = textBox().style.transform
    const onScreen = f.canvas.viewportTransform
    f.canvas.viewportTransform = [0.5, 0, 0, 0.5, 0, 0]
    f.canvas.fire('after:render', { ctx: {} as CanvasRenderingContext2D })
    f.canvas.viewportTransform = onScreen
    expect(textBox().style.transform).toBe(place)
  })

  it('forgets the picked cell when the table is let go, so a box dragged round it picks the whole table', () => {
    const f = makeFigure()
    const { table, mouse, box } = typing(f)
    key('Escape')
    expect(table.cellRange).toBeDefined()
    mouse.click(5, 5)
    mouse.drag([box.left - 20, box.top - 20], [box.left + box.width + 20, box.top + box.height + 20])
    expect(f.canvas.getActiveObject()).toBe(table)
    expect(table.cellRange).toBeUndefined()
  })

  it('keeps the changed cell picked through undo and redo', async () => {
    const f = makeFigure()
    const { table } = typing(f)
    key('Tab')
    type('Mid')
    key('Escape')
    const active = () => f.canvas.getActiveObject() as TableObject
    const mid = { r0: 0, c0: 1, r1: 0, c1: 1 }
    f.undo()
    await vi.waitFor(() => expect(active()?.cellRange).toEqual(mid))
    expect(active()).not.toBe(table)
    expect(texts(active())[0]?.[1]).toBe('')
    f.redo()
    await vi.waitFor(() => expect(texts(active())[0]?.[1]).toBe('Mid'))
    expect(active().cellRange).toEqual(mid)
  })
})

describe('table rows from the right-click menu, and resizing without stretching (BIO-153)', () => {
  function addTable(f: FigureCanvas) {
    f.addTable()
    return f.canvas.getActiveObject() as TableObject
  }
  const inCell = (table: TableObject, r: number, c: number) => {
    const box = table.getBoundingRect()
    const { colWidths, rowHeights } = table.table
    return { x: box.left + c * colWidths[0]! + 8, y: box.top + r * rowHeights[0]! + 8 }
  }
  function rightClick(f: FigureCanvas, at: { x: number; y: number }) {
    const send = (type: string, target: EventTarget) => target.dispatchEvent(new MouseEvent(type, { clientX: at.x, clientY: at.y, bubbles: true, button: 2 }))
    send('mousedown', f.canvas.upperCanvasEl)
    send('mouseup', document)
    f.selectForMenu(at)
  }
  const stretch = (table: TableObject) => {
    const { x, y } = table.getObjectScaling()
    return [x, y].map((value) => Math.round(value * 1000) / 1000)
  }
  const width = (table: TableObject) => table.table.colWidths.reduce((a, b) => a + b, 0)
  function tableAndBox(f: FigureCanvas, group = false) {
    const table = addTable(f)
    addBox(f)
    f.selectAll()
    if (group) f.group()
    const holder = f.canvas.getActiveObject()!
    holder.setCoords()
    const { x, y } = holder.oCoords.br!
    return { table, from: { x, y }, to: { x: x + 120, y: y + 90 } }
  }

  it('a right-click keeps or picks the cell under it, and Delete row removes that row', () => {
    const f = makeFigure()
    const table = addTable(f)
    const first = inCell(table, 0, 0)
    pointer(f).click(first.x, first.y)
    rightClick(f, first)
    expect(table.cellRange).toEqual({ r0: 0, c0: 0, r1: 0, c1: 0 })
    rightClick(f, inCell(table, 1, 1))
    expect(table.cellRange).toEqual({ r0: 1, c0: 1, r1: 1, c1: 1 })
    const rows = table.table.cells.map((row) => row)
    f.tableCommand('delete-rows')
    expect(table.table.cells).toEqual(rows.filter((_, r) => r !== 1))
  })

  it('a typed size goes into the columns, not into a stretch', () => {
    const f = makeFigure()
    const table = addTable(f)
    const before = width(table)
    f.resize({ width: before * 1.5 }, false)
    expect(stretch(table)).toEqual([1, 1])
    expect(width(table)).toBeCloseTo(before * 1.5)
  })

  it.each([
    ['together with another object', false],
    ['in a group', true],
  ])('a table resized %s is never stretched, mid-drag or after', (_, group) => {
    const f = makeFigure()
    const { table, from, to } = tableAndBox(f, group)
    const before = width(table)
    const mouse = pointer(f)
    mouse.press(from.x, from.y)
    mouse.move(to.x, to.y)
    expect(stretch(table)).toEqual([1, 1])
    expect(width(table)).toBeGreaterThan(before * 1.05)
    mouse.release(to.x, to.y)
    expect(stretch(table)).toEqual([1, 1])
    if (group) {
      f.ungroup()
      expect([table.scaleX, table.scaleY]).toEqual([1, 1])
      expect(width(table)).toBeGreaterThan(before * 1.05)
    }
  })
})

describe('telling the screen about changes while dragging (BIO-88)', () => {
  it('sends at most one update per frame during a drag, and the final one when it is let go', async () => {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    const states: CanvasState[] = []
    f.subscribe((state) => states.push(state))
    states.length = 0
    const mouse = pointer(f)
    mouse.press(150, 150)
    for (let step = 1; step <= 10; step++) mouse.move(150 + step * 4, 150)
    expect(states.filter((state) => state.transforming)).toHaveLength(0)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(states.filter((state) => state.transforming)).toHaveLength(1)
    expect(states.at(-1)?.selection?.left).toBeCloseTo(box.left)
    mouse.move(200, 150)
    mouse.release(200, 150)
    const afterRelease = states.length
    expect(states.at(-1)?.transforming).toBe(false)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(states).toHaveLength(afterRelease)
  })
})

describe('arrow-key nudge (BIO-126)', () => {
  it('moves the selection a pixel at a time, with a burst of presses as one undo step', async () => {
    const f = makeFigure()
    const rect = addBox(f)
    f.canvas.setActiveObject(rect)
    const { left, top } = rect
    expect(f.nudge(1, 0, false)).toBe(true)
    f.nudge(1, 0, false)
    f.nudge(1, 0, false)
    f.nudge(0, 1, true)
    expect(rect.left).toBe(left + 3)
    expect(rect.top).toBe(top + 10)
    expect(f.canvas.getActiveObject()).toBe(rect)
    f.undo()
    await settle()
    const back = f.canvas.getObjects()[0]!
    expect(back.left).toBe(left)
    expect(back.top).toBe(top)
  })

  it('moves a whole selection, and by a grid step with the grid on', () => {
    const f = makeFigure()
    const first = addBox(f)
    const second = f.addShape({ kind: 'rectangle', left: 400, top: 300, width: 50, height: 50, fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 1 })
    const [was1, was2] = [first.left, second.left]
    f.selectAll()
    f.setGrid(8)
    f.nudge(-1, 0, false)
    expect(f.canvas.getActiveObjects()).toHaveLength(2)
    f.canvas.discardActiveObject()
    expect(first.left).toBe(was1 - 8)
    expect(second.left).toBe(was2 - 8)
  })

  it('leaves locked objects where they are, and does nothing when all are locked', () => {
    const f = makeFigure()
    const rect = addBox(f)
    f.canvas.setActiveObject(rect)
    f.toggleLock()
    const { left } = rect
    expect(f.nudge(1, 0, false)).toBe(false)
    expect(rect.left).toBe(left)
  })
})

describe('the Text tool and undo (BIO-136)', () => {
  async function placeByClick(f: FigureCanvas): Promise<IText> {
    f.setTool('text')
    pointer(f).click(300, 300)
    const text = f.canvas.getActiveObject() as IText
    await vi.waitFor(() => expect(text.isEditing).toBe(true))
    return text
  }

  function type(text: IText, words: string) {
    const input = text.hiddenTextarea!
    input.value = words
    input.selectionStart = input.selectionEnd = words.length
    input.dispatchEvent(new Event('input'))
  }

  const texts = (f: FigureCanvas) => f.canvas.getObjects().map((object) => (object as IText).text)

  it('switches back to Select, so a click on empty page only lets go of the new text', async () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    const text = await placeByClick(f)
    expect(state?.tool).toBe('select')
    text.exitEditing()
    pointer(f).click(700, 600)
    expect(f.canvas.getActiveObject()).toBeUndefined()
    expect(texts(f)).toEqual(['Label'])
  })

  it('one Undo removes a new text and what was typed into it, and Redo brings both back', async () => {
    const f = makeFigure()
    const text = await placeByClick(f)
    type(text, 'Hello')
    text.exitEditing()
    expect(texts(f)).toEqual(['Hello'])
    f.undo()
    await vi.waitFor(() => expect(texts(f)).toEqual([]))
    f.redo()
    await vi.waitFor(() => expect(texts(f)).toEqual(['Hello']))
  })

  it('also with the Place button of phones', async () => {
    const f = makeFigure()
    f.placeWithTool('text')
    const text = f.canvas.getActiveObject() as IText
    type(text, 'Hello')
    text.exitEditing()
    f.undo()
    await vi.waitFor(() => expect(texts(f)).toEqual([]))
  })

  it('a change of look while first typing is part of the same step', async () => {
    const f = makeFigure()
    const text = await placeByClick(f)
    type(text, 'Hello')
    await f.changeText({ underline: true })
    text.exitEditing()
    f.undo()
    await vi.waitFor(() => expect(texts(f)).toEqual([]))
  })

  it('typing in the text again later is its own step', async () => {
    const f = makeFigure()
    const text = await placeByClick(f)
    type(text, 'Hello')
    text.exitEditing()
    text.enterEditing()
    text.selectAll()
    type(text, 'World')
    text.exitEditing()
    f.undo()
    await vi.waitFor(() => expect(texts(f)).toEqual(['Hello']))
  })
})

describe('icon panel limits (BIO-159)', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="64" fill="#0072b2"/></svg>`

  it('holds a typed size to three times the page, proportions and all', async () => {
    const figure = makeFigure()
    const icon = await figure.addSvg(svg, 'Box', { x: 300, y: 200 })
    figure.canvas.setActiveObject(icon)
    figure.resize({ height: 99999 }, true)
    expect(icon.getScaledWidth()).toBeLessThan(3100)
    expect(icon.getScaledHeight()).toBeLessThan(1600)
  })

  it('takes a dropped icon only on the page', () => {
    const figure = makeFigure()
    expect(figure.takesDropAt({ x: 500, y: 400 })).toBe(true)
    expect(figure.takesDropAt({ x: 500, y: 860 })).toBe(false)
    expect(figure.takesDropAt({ x: -5, y: 400 })).toBe(false)
  })
})

describe('charts in groups, titles and undo (BIO-164)', () => {
  async function placeTwo(f: FigureCanvas) {
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(500, 400)
    f.updateChart((c) => ({ ...c, width: 200, height: 150 }))
    await f.duplicate()
    const charts = () => f.canvas.getObjects().filter((object) => object instanceof ChartObject)
    await vi.waitFor(() => expect(charts()).toHaveLength(2))
    return charts
  }

  it('gives stretched charts a real new size when their group is resized, and leaves them unstretched on ungroup', async () => {
    const f = makeFigure()
    const charts = await placeTwo(f)
    const inside = charts()
    f.selectAll()
    f.group()
    const group = f.canvas.getActiveObject() as Group
    const before = group.getBoundingRect().width
    group.set({ scaleX: 2 })
    group.setCoords()
    f.canvas.fire('object:modified', { target: group, action: 'scaleX' })
    expect(inside[0]!.chart.width).toBeCloseTo(400, 0)
    expect(inside[0]!.getObjectScaling().x).toBeCloseTo(1, 5)
    expect(group.getBoundingRect().width).toBeCloseTo(before * 2, 0)
    f.ungroup()
    for (const chart of charts()) {
      expect(chart.scaleX).toBeCloseTo(1, 5)
      expect(chart.chart.width).toBeCloseTo(400, 0)
      expect(chart.chart.height).toBeCloseTo(150, 0)
    }
  })

  it('does the same for several charts stretched together as a selection', async () => {
    const f = makeFigure()
    const charts = await placeTwo(f)
    f.selectAll()
    const selection = f.canvas.getActiveObject()!
    selection.set({ scaleX: 1.5 })
    selection.setCoords()
    f.canvas.fire('object:modified', { target: selection, action: 'scaleX' })
    f.clearSelection()
    for (const chart of charts()) {
      expect(chart.scaleX).toBeCloseTo(1, 5)
      expect(chart.chart.width).toBeCloseTo(300, 0)
    }
  })

  it('keeps what was typed into a chart title when Escape ends typing', async () => {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    f.setTool('chart')
    pointer(f).click(500, 400)
    const chart = f.canvas.getObjects().find((object) => object instanceof ChartObject)!
    const title = chart.drawing().texts.find((t) => t.role.kind === 'title')!
    const middle = chart.toScreen({ x: title.x + 4, y: title.y - 3 })
    pointer(f).doubleClick(middle.x, middle.y)
    const box = f.canvas.getActiveObject() as IText
    expect(box.isEditing).toBe(true)
    box.text = 'New title'
    box.onKeyDown(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(chart.chart.title).toBe('New title')
  })

  it('never reports an empty selection while Undo reloads the page, so open settings stay open', async () => {
    const f = makeFigure()
    const states: CanvasState[] = []
    f.setTool('chart')
    pointer(f).click(500, 400)
    f.updateChart((c) => ({ ...c, kind: 'line' }))
    f.subscribe((state) => states.push(state))
    states.length = 0
    f.undo()
    await vi.waitFor(() => expect(states.at(-1)?.selection?.chart?.kind).toBe('bar'))
    expect(states.filter((state) => !state.selection)).toEqual([])
  })
})

describe('Escape cancels a drag (BIO-166)', () => {
  const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  const boxes = (f: FigureCanvas) => f.canvas.getObjects().filter((object) => object instanceof Rect)
  const shape = (object: FabricObject) => [object.left, object.top, object.getScaledWidth(), object.getScaledHeight(), object.angle].map(Math.round)

  function selectedBox() {
    const f = makeFigure()
    const box = addBox(f)
    f.canvas.setActiveObject(box)
    f.canvas.renderAll()
    return { f, box, before: shape(box), mouse: pointer(f) }
  }

  type Drag = (box: FabricObject) => { from: [number, number]; to: [number, number] }
  const fromHandle = (key: 'br' | 'mtr', dx: number, dy: number): Drag => (box) => {
    const { x, y } = box.oCoords[key]!
    return { from: [x, y], to: [x + dx, y + dy] }
  }

  async function canceledDrag(drag: Drag) {
    const { f, box, before, mouse } = selectedBox()
    const { from, to } = drag(box)
    mouse.press(...from)
    mouse.move(...to)
    expect(shape(box)).not.toEqual(before)
    escape()
    await vi.waitFor(() => expect(boxes(f)[0]).not.toBe(box))
    expect(shape(boxes(f)[0]!)).toEqual(before)
    mouse.move(to[0] + 40, to[1] + 40)
    mouse.release(to[0] + 40, to[1] + 40)
    expect(shape(boxes(f)[0]!)).toEqual(before)
    expect(f.canvas.getActiveObject()).toBe(boxes(f)[0])
    return { f, mouse }
  }

  it('puts a moved object back with no undo step, and the next drag works as usual', async () => {
    const { f, mouse } = await canceledDrag(() => ({ from: [200, 150], to: [350, 250] }))
    mouse.drag([200, 150], [300, 150])
    expect(boxes(f)[0]!.left).toBeCloseTo(200, 0)
    f.undo()
    await vi.waitFor(() => expect(boxes(f)[0]!.left).toBeCloseTo(100, 0))
    f.undo()
    await vi.waitFor(() => expect(boxes(f)).toHaveLength(0))
  })

  it('puts a resized object back to its size', async () => {
    await canceledDrag(fromHandle('br', 100, 50))
  })

  it('puts a turned object back to its angle', async () => {
    await canceledDrag(fromHandle('mtr', 100, 80))
  })

  it('removes the copy of an Alt + drag and selects the original again', async () => {
    const { f, before } = selectedBox()
    f.canvas.upperCanvasEl.dispatchEvent(new MouseEvent('mousedown', { clientX: 200, clientY: 150, bubbles: true, button: 0, buttons: 1, altKey: true }))
    await settle()
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 350, clientY: 150, bubbles: true, buttons: 1, altKey: true }))
    expect(boxes(f)).toHaveLength(2)
    escape()
    await vi.waitFor(() => expect(boxes(f)).toHaveLength(1))
    document.dispatchEvent(new MouseEvent('mouseup', { clientX: 350, clientY: 150, bubbles: true }))
    expect(shape(boxes(f)[0]!)).toEqual(before)
    expect(f.canvas.getActiveObject()).toBe(boxes(f)[0])
  })

  it('keeps Escape from the rest of the editor only while something is held', () => {
    const { mouse } = selectedBox()
    const heard = vi.fn()
    window.addEventListener('keydown', heard)
    mouse.press(200, 150)
    mouse.move(300, 150)
    escape()
    expect(heard).not.toHaveBeenCalled()
    mouse.release(300, 150)
    escape()
    expect(heard).toHaveBeenCalledOnce()
    window.removeEventListener('keydown', heard)
  })
})

describe("a table cell's own text style (BIO-171)", () => {
  it('survives saving and reopening, and each change is its own Undo step', async () => {
    const f = makeFigure()
    f.addTable()
    const table = () => f.canvas.getObjects()[0] as TableObject
    table().cellRange = { r0: 1, c0: 0, r1: 1, c1: 0 }
    f.setTableStyle({ textColor: '#d55e00' })
    table().cellRange = { r0: 2, c0: 0, r1: 2, c1: 0 }
    f.setTableStyle({ textColor: '#0072b2' })
    f.setTableStyle({ fontSize: 18 })

    const element = document.createElement('canvas')
    document.body.append(element)
    const reopened = new FigureCanvas(element, { width: 1000, height: 800 }, f.serialize())
    await settle()
    const cells = (reopened.canvas.getObjects()[0] as TableObject).table.cells
    expect(cells[1]![0]).toMatchObject({ color: '#d55e00' })
    expect(cells[2]![0]).toMatchObject({ color: '#0072b2', size: 18 })
    await reopened.dispose()

    f.undo()
    await settle()
    expect(table().table.cells[2]![0]).toEqual({ text: '', color: '#0072b2' })
    f.undo()
    await settle()
    expect(table().table.cells[2]![0]).toEqual({ text: '' })
    expect(table().table.cells[1]![0]).toEqual({ text: '', color: '#d55e00' })
  })
})

describe('picking a part of a selected chart (BIO-84)', () => {
  async function chartWithParts() {
    const f = makeFigure()
    const { ChartObject } = await import('./ChartObject')
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    f.setTool('chart')
    pointer(f).click(500, 400)
    const chart = f.canvas.getObjects().find((object): object is InstanceType<typeof ChartObject> => object instanceof ChartObject)!
    f.updateChart((c) => ({ ...c, title: 'Cell viability', legend: true }))
    const middleOf = (kind: 'title' | 'legend') => {
      const text = chart.drawing().texts.find((t) => t.role.kind === kind)!
      const box = textBox(text, measureText)
      const at = chart.toScreen({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
      return [at.x, at.y] as [number, number]
    }
    return { f, chart, middleOf, part: () => state?.selection?.chartPart, selected: () => f.canvas.getActiveObject() }
  }

  it('gives the picked part its own box on the page, inside the chart, for placing the bar (BIO-84)', async () => {
    const { f, chart, middleOf, part } = await chartWithParts()
    const mouse = pointer(f)
    let info: CanvasState | undefined
    f.subscribe((next) => (info = next))
    const [x, y] = middleOf('title')
    mouse.click(x, y)
    expect(part()).toEqual({ kind: 'title' })
    const box = info!.selection!.chartPartBounds!
    const whole = info!.selection!.bounds
    expect(box.width).toBeGreaterThan(0)
    expect(box.height).toBeLessThan(whole.height)
    expect(box.left).toBeGreaterThanOrEqual(whole.left)
    expect(box.top).toBeGreaterThanOrEqual(whole.top)
    expect(box.left + box.width).toBeLessThanOrEqual(whole.left + whole.width)
    expect(box.top + box.height).toBeLessThanOrEqual(whole.top + whole.height)
    mouse.click(chart.left + chart.width / 2, chart.top + chart.height / 2)
    expect(info!.selection!.chartPartBounds).toBeUndefined()
  })

  it('picks the name with a click, but a press that drags moves the chart and picks nothing', async () => {
    const { f, chart, middleOf, part } = await chartWithParts()
    const mouse = pointer(f)
    const [x, y] = middleOf('title')
    mouse.click(x, y)
    expect(part()).toEqual({ kind: 'title' })
    mouse.click(chart.left + chart.width / 2, chart.top + chart.height / 2)
    expect(part()).toBeUndefined()
    const left = chart.left
    mouse.press(x, y)
    mouse.move(x + 30, y)
    mouse.move(x + 60, y)
    expect(part()).toBeUndefined()
    expect(chart.left).toBeGreaterThan(left)
    mouse.release(x + 60, y)
    expect(part()).toBeUndefined()
    expect(f.canvas.getActiveObject()).toBe(chart)
  })

  it('does not pick on the first click of an unselected chart, nor a tick label', async () => {
    const { f, chart, middleOf, part } = await chartWithParts()
    f.canvas.discardActiveObject()
    f.canvas.requestRenderAll()
    const [x, y] = middleOf('title')
    pointer(f).click(x, y)
    expect(f.canvas.getActiveObject()).toBe(chart)
    expect(part()).toBeUndefined()
    const tick = chart.drawing().texts.find((t) => t.role.kind === 'tick')!
    const box = textBox(tick, measureText)
    const at = chart.toScreen({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
    pointer(f).click(x, y)
    expect(part()).toEqual({ kind: 'title' })
    pointer(f).click(at.x, at.y)
    expect(part()).toBeUndefined()
  })

  it('lets go of the part with Escape (the chart stays selected) and when another object is selected', async () => {
    const { f, chart, middleOf, part } = await chartWithParts()
    pointer(f).click(...middleOf('title'))
    expect(part()).toEqual({ kind: 'title' })
    expect(f.tableKey({ key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })).toBe(true)
    expect(part()).toBeUndefined()
    expect(f.canvas.getActiveObject()).toBe(chart)
    pointer(f).click(...middleOf('title'))
    expect(part()).toEqual({ kind: 'title' })
    const other = f.addShape({ kind: 'rectangle', left: 20, top: 20, width: 40, height: 40, fill: '#fff', stroke: '#000', strokeWidth: 1 })
    f.canvas.setActiveObject(other)
    expect(part()).toBeUndefined()
    f.canvas.setActiveObject(chart)
    expect(part()).toBeUndefined()
  })

  it('ends the pick when the chart no longer draws that part, such as a hidden legend', async () => {
    const { f, middleOf, part } = await chartWithParts()
    pointer(f).click(...middleOf('legend'))
    expect(part()).toEqual({ kind: 'legend' })
    f.updateChart((c) => ({ ...c, legend: false }))
    expect(part()).toBeUndefined()
    f.updateChart((c) => ({ ...c, legend: true }))
    expect(part()).toBeUndefined()
  })
})
