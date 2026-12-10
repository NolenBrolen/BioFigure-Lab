// @vitest-environment jsdom
import '../test/canvas-stub'

import { IText } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { scaleBarBlock } from './blocks'
import { FigureCanvas, type CanvasState } from './FigureCanvas'
import { ScaleBar, barPx, roundValue, scaleBarMarks, type ScaleBarLook } from './scale-bar'

let figures: FigureCanvas[] = []

afterEach(async () => {
  for (const figure of figures) await figure.dispose()
  figures = []
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

/** Mouse events the way a browser sends them to the canvas: press on it, move and let go anywhere. */
function pointer(figure: FigureCanvas) {
  const upper = figure.canvas.upperCanvasEl
  const at = (type: string, x: number, y: number, target: EventTarget, shiftKey = false) =>
    target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, shiftKey, bubbles: true, button: 0, buttons: type === 'mouseup' ? 0 : 1, detail: 1 }))
  return {
    press: (x: number, y: number, shift?: boolean) => at('mousedown', x, y, upper, shift),
    move: (x: number, y: number, shift?: boolean) => at('mousemove', x, y, document, shift),
    release: (x: number, y: number, shift?: boolean) => at('mouseup', x, y, document, shift),
  }
}

const bars = (f: FigureCanvas) => f.canvas.getObjects().filter((object): object is ScaleBar => object instanceof ScaleBar)
const label = (bar: ScaleBar) => scaleBarMarks(bar.scaleBar).marks.flatMap((mark) => (mark.kind === 'text' ? [mark] : []))[0]

/** A figure with a scale bar placed from the Blocks tool, selected. */
function withScaleBar(look: ScaleBarLook = 'plain') {
  const element = document.createElement('canvas')
  document.body.append(element)
  const f = new FigureCanvas(element, { width: 1000, height: 800 })
  figures.push(f)
  let state: CanvasState | undefined
  f.subscribe((next) => (state = next))
  f.addBlock(scaleBarBlock(look))
  const bar = bars(f)[0]!
  return { f, bar, mouse: pointer(f), selection: () => state?.selection }
}

describe('scale bars', () => {
  it('is placed selected as a 10 µm bar, exports as vector with plain paint, and one Undo takes it away', async () => {
    const { f, bar, selection } = withScaleBar('plate')
    expect(f.canvas.getActiveObject()).toBe(bar)
    expect(selection()?.kind).toBe('scalebar')
    expect(selection()?.scaleBar).toMatchObject({ length: 10, unit: 'µm', label: 'above' })
    const svg = bar.toSVG()
    expect(svg).toContain('10 µm')
    // The plate's see-through paint is written as a color and an opacity, which every editor reads.
    expect(svg).not.toContain('rgba(')
    expect(svg).toContain('fill-opacity')
    f.undo()
    await settle()
    expect(bars(f)).toHaveLength(0)
  })

  it('dragging an end makes the bar longer mid-drag, the number following in round values; nothing stretches and the other end stays', () => {
    const { bar, mouse } = withScaleBar()
    const leftEnd = bar.barPoint('left')
    const { size, thick } = bar.scaleBar
    const handle = bar.oCoords.mr!
    mouse.press(handle.x, handle.y)
    mouse.move(handle.x + 40, handle.y)
    mouse.move(handle.x + 96, handle.y)
    // Mid-drag: about twice as long, so 20 µm, and the bar is exactly that long.
    expect(bar.scaleX).toBe(1)
    expect(bar.scaleBar.length).toBe(20)
    expect(barPx(bar.scaleBar)).toBeCloseTo(200, 5)
    expect(bar.barPoint('right').x - bar.barPoint('left').x).toBeCloseTo(200, 5)
    expect(bar.barPoint('left').x).toBeCloseTo(leftEnd.x, 5)
    expect(label(bar)?.text).toBe('20 µm')
    expect(label(bar)?.size).toBe(size)
    expect(bar.scaleBar.thick).toBe(thick)
    mouse.move(handle.x + 330, handle.y)
    expect(bar.scaleBar.length).toBe(50)
    mouse.release(handle.x + 330, handle.y)
    expect(bar.scaleX).toBe(1)
    expect(bar.barPoint('left').x).toBeCloseTo(leftEnd.x, 5)
    // From the left end the right one stays put.
    const rightEnd = bar.barPoint('right')
    const left = bar.oCoords.ml!
    mouse.press(left.x, left.y)
    mouse.move(left.x + 150, left.y)
    mouse.move(left.x + 300, left.y)
    expect(bar.scaleBar.length).toBe(20)
    expect(bar.barPoint('right').x).toBeCloseTo(rightEnd.x, 5)
    mouse.release(left.x + 300, left.y)
    expect([0.7, 3, 14, 36, 80, 140].map(roundValue)).toEqual([0.5, 2, 10, 50, 100, 100])
  })

  it('Shift frees the length mid-drag, the label and panel following; letting go of Shift rounds again', () => {
    const { bar, mouse, selection } = withScaleBar()
    const leftEnd = bar.barPoint('left')
    const handle = bar.oCoords.mr!
    // Shift already held at the press, which Fabric would otherwise take as a skew.
    mouse.press(handle.x, handle.y, true)
    mouse.move(handle.x + 20, handle.y, true)
    mouse.move(handle.x + 37, handle.y, true)
    const length = bar.scaleBar.length
    expect(length).toBeGreaterThan(12)
    expect(length).toBeLessThan(15)
    expect(roundValue(length)).not.toBe(length)
    expect(label(bar)?.text).toBe(`${length} µm`)
    expect(bar.scaleX).toBe(1)
    expect(bar.skewY).toBe(0)
    expect(bar.barPoint('right').x - bar.barPoint('left').x).toBeCloseTo(length * 10, 5)
    expect(bar.barPoint('left').x).toBeCloseTo(leftEnd.x, 5)
    // Shift let go mid-drag: round values again; held again: free again.
    mouse.move(handle.x + 96, handle.y)
    expect(bar.scaleBar.length).toBe(20)
    mouse.move(handle.x + 37, handle.y, true)
    expect(bar.scaleBar.length).toBe(length)
    // Letting go keeps the free length.
    mouse.release(handle.x + 37, handle.y, true)
    expect(bar.scaleBar.length).toBe(length)
    expect(selection()?.scaleBar?.length).toBe(length)
  })

  it('a whole Shift-drag of the left end is one Undo step', async () => {
    const { f, bar, mouse } = withScaleBar()
    const rightEnd = bar.barPoint('right')
    const handle = bar.oCoords.ml!
    mouse.press(handle.x, handle.y, true)
    for (const dx of [-10, -23, -37]) mouse.move(handle.x + dx, handle.y, true)
    mouse.release(handle.x - 37, handle.y, true)
    expect(bar.scaleBar.length).toBeGreaterThan(12)
    expect(bar.barPoint('right').x).toBeCloseTo(rightEnd.x, 5)
    f.undo()
    await settle()
    expect(bars(f)[0]!.scaleBar.length).toBe(10)
    expect(bars(f)[0]!.barPoint('right').x).toBeCloseTo(rightEnd.x, 5)
  })

  it('a typed length or scale changes the bar from its left end; a new unit only relabels it', () => {
    const { f, bar } = withScaleBar()
    const leftEnd = bar.barPoint('left')
    f.setScaleBar({ length: 25 })
    expect(bar.barPoint('right').x - bar.barPoint('left').x).toBeCloseTo(250, 5)
    expect(bar.barPoint('left').x).toBeCloseTo(leftEnd.x, 5)
    f.setScaleBar({ scale: 4 })
    expect(bar.barPoint('right').x - bar.barPoint('left').x).toBeCloseTo(100, 5)
    expect(label(bar)?.text).toBe('25 µm')
    f.setScaleBar({ unit: 'nm' })
    expect(label(bar)?.text).toBe('25 nm')
    expect(bar.barPoint('right').x - bar.barPoint('left').x).toBeCloseTo(100, 5)
    expect(bar.barPoint('left').x).toBeCloseTo(leftEnd.x, 5)
  })

  it('switching through every style and back keeps the bar exactly as long and where it was, and keeps the color', () => {
    const { f, bar } = withScaleBar()
    f.setScaleBar({ color: '#ffffff', length: 20 })
    const start = { left: bar.barPoint('left'), right: bar.barPoint('right') }
    for (const look of ['plate', 'ruler', 'plain', 'ruler', 'plate', 'plain'] as const) {
      f.setScaleBar({ look })
      expect(bar.barPoint('left').x).toBeCloseTo(start.left.x, 5)
      expect(bar.barPoint('right').x).toBeCloseTo(start.right.x, 5)
      expect(bar.barPoint('left').y).toBeCloseTo(start.left.y, 5)
      expect(bar.scaleBar.color).toBe('#ffffff')
    }
    // The label under it, or none, leaves the bar where it is too.
    f.setScaleBar({ label: 'below' })
    expect(bar.barPoint('left').y).toBeCloseTo(start.left.y, 5)
    f.setScaleBar({ label: 'off' })
    expect(label(bar)).toBeUndefined()
    expect(bar.barPoint('left').y).toBeCloseTo(start.left.y, 5)
  })

  it('Detach leaves plain shapes and the label text where the scale bar was, all selected, and Undo brings it back', async () => {
    const { f, bar } = withScaleBar('ruler')
    const area = bar.getBoundingRect()
    expect(f.detachScaleBar()).toBe(true)
    expect(bars(f)).toHaveLength(0)
    const parts = f.canvas.getActiveObjects()
    expect(parts.flatMap((part) => (part instanceof IText ? [part.text] : []))).toEqual(['10 µm'])
    // The line and both caps, each with its halo.
    expect(parts.filter((part) => !(part instanceof IText))).toHaveLength(6)
    for (const part of parts) {
      const box = part.getBoundingRect()
      expect(box.left).toBeGreaterThanOrEqual(area.left - 2)
      expect(box.top).toBeGreaterThanOrEqual(area.top - 2)
      expect(box.left + box.width).toBeLessThanOrEqual(area.left + area.width + 2)
      expect(box.top + box.height).toBeLessThanOrEqual(area.top + area.height + 2)
    }
    f.undo()
    await settle()
    expect(bars(f)).toHaveLength(1)
    expect(bars(f)[0]!.scaleBar.look).toBe('ruler')
  })

  it('a typed length or scale is held to a bar that can be drawn on the page, and the number says what was used (BIO-162)', () => {
    const { f, bar } = withScaleBar()
    f.setScaleBar({ length: 0.001 })
    expect(bar.scaleBar.length).toBe(0.4)
    expect(label(bar)?.text).toBe('0.4 µm')
    f.setScaleBar({ length: 100000 })
    expect(bar.scaleBar.length).toBe(100)
    expect(barPx(bar.scaleBar)).toBe(1000)
    f.setScaleBar({ scale: 500 })
    expect(bar.scaleBar).toMatchObject({ length: 100, scale: 10 })
  })
})
