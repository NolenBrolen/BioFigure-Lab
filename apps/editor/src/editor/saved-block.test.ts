// @vitest-environment jsdom
import '../test/canvas-stub'

import { Group, type FabricObject } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { legendBlock, sequenceOfSpaces } from './blocks'
import { canSaveAsBlock } from './canvas-actions'
import { FigureCanvas, idOf, type CanvasState } from './FigureCanvas'
import { PanelBlock, panelIdOf, setPanelId } from './panel-block'
import { SequenceBlock } from './sequence-block'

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

const settle = () => new Promise((resolve) => setTimeout(resolve))
/** Two parts, like a library icon (a one-part SVG loads as a plain shape). */
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="60" height="40" fill="#8fc6cc"/><rect x="70" width="20" height="20" fill="#bc918f"/></svg>`
const objectsOf = (f: FigureCanvas) => f.canvas.getObjects()
const box = (object: FabricObject) => object.getBoundingRect()
const kinds = (objects: FabricObject[]) => objects.map((object) => object.constructor.name)
const squareAt = (f: FigureCanvas, left: number, top: number) => f.addShape({ kind: 'rectangle', left, top, width: 40, height: 40, fill: '#dbeafe', stroke: '#1f2937', strokeWidth: 1 })

/** A panel holding two icons and a square, off to the left of the page, selected. */
async function withFilledPanel() {
  const f = makeFigure()
  f.addPanel()
  const panel = objectsOf(f).find((object): object is PanelBlock => object instanceof PanelBlock)!
  panel.set({ left: 100, top: 100 })
  panel.setCoords()
  const first = await f.addSvg(ICON, 'One', { x: 200, y: 200 })
  const second = await f.addSvg(ICON, 'Two', { x: 300, y: 200 })
  const plain = squareAt(f, 230, 150)
  for (const object of [first, second, plain]) setPanelId(object, idOf(panel))
  f.canvas.discardActiveObject()
  f.canvas.setActiveObject(panel)
  return { f, panel, contents: [first, second, plain] }
}

describe('saving and placing a block', () => {
  it('a saved panel with its contents is placed as a copy of its own, in the middle of the page, undone in one step', async () => {
    const { f, panel, contents } = await withFilledPanel()
    const saved = await f.savedBlockOfSelection()
    expect(saved?.objects).toHaveLength(4)
    expect(saved?.svg).toContain('viewBox')
    const before = objectsOf(f).length

    await f.placeSavedBlock(saved!.objects)
    const all = objectsOf(f)
    expect(all).toHaveLength(before + 4)
    const copy = all.slice(before)
    // The same kinds in the same order, with the same sizes.
    expect(kinds(copy)).toEqual(kinds([panel, ...contents]))
    copy.forEach((object, i) => {
      const original = [panel, ...contents][i]!
      expect(box(object).width).toBeCloseTo(box(original).width, 1)
      expect(box(object).height).toBeCloseTo(box(original).height, 1)
    })
    // The same places relative to each other.
    const [copyPanel, ...copyContents] = copy as [PanelBlock, ...FabricObject[]]
    copyContents.forEach((object, i) => {
      expect(box(object).left - box(copyPanel).left).toBeCloseTo(box(contents[i]!).left - box(panel).left, 1)
      expect(box(object).top - box(copyPanel).top).toBeCloseTo(box(contents[i]!).top - box(panel).top, 1)
    })
    // Centered on the page (1000 x 800).
    const left = Math.min(...copy.map((object) => box(object).left))
    const right = Math.max(...copy.map((object) => box(object).left + box(object).width))
    const top = Math.min(...copy.map((object) => box(object).top))
    const bottom = Math.max(...copy.map((object) => box(object).top + box(object).height))
    expect((left + right) / 2).toBeCloseTo(500, 1)
    expect((top + bottom) / 2).toBeCloseTo(400, 1)
    // Ids of its own, and what it holds belongs to the copied panel, not the original.
    const originalIds = new Set([panel, ...contents].map(idOf))
    for (const object of copy) expect(originalIds.has(idOf(object))).toBe(false)
    for (const object of copyContents) expect(panelIdOf(object)).toBe(idOf(copyPanel))
    // The block is the selection, as after placing one from its card.
    expect(f.canvas.getActiveObjects()).toEqual([copyPanel])
    // The icons are drawn in the data: their parts come back with the copy.
    expect((copyContents[0] as Group).getObjects().length).toBe(2)

    f.undo()
    await settle()
    expect(objectsOf(f)).toHaveLength(before)
  })

  it('a saved sequence stays a sequence: its steps belong to the copy and it still adds a step of its own', async () => {
    const f = makeFigure()
    for (const left of [100, 250, 400]) squareAt(f, left, 300)
    f.selectAll()
    f.makeRow()
    const sequence = objectsOf(f).find((object): object is SequenceBlock => object instanceof SequenceBlock)!
    f.canvas.discardActiveObject()
    f.canvas.setActiveObject(sequence)
    const saved = await f.savedBlockOfSelection()
    expect(saved?.objects).toHaveLength(4)

    // Placed on another figure: it doesn't depend on where it was saved.
    const other = makeFigure()
    await other.placeSavedBlock(saved!.objects)
    const placed = objectsOf(other).find((object): object is SequenceBlock => object instanceof SequenceBlock)
    expect(placed).toBeDefined()
    const stepsOf = () => objectsOf(other).filter((object) => panelIdOf(object) === idOf(placed!))
    expect(stepsOf()).toHaveLength(3)
    expect(idOf(placed!)).not.toBe(idOf(sequence))

    other.addStep()
    expect(stepsOf()).toHaveLength(4)
    // The original, on the first figure, is untouched.
    expect(objectsOf(f).filter((object) => panelIdOf(object) === idOf(sequence))).toHaveLength(3)
  })

  it('a placed block alone is not offered as a block, even with all it holds selected; blocks only get no Fill, Outline or Width (BIO-162)', () => {
    const f = makeFigure()
    let state: CanvasState | undefined
    f.subscribe((next) => (state = next))
    f.addBlock(sequenceOfSpaces('arrows'))
    expect(canSaveAsBlock(state!.selection!)).toBe(false)
    f.canvas.discardActiveObject()
    f.selectAll()
    expect(state?.selection?.kind).toBe('multiple')
    expect(canSaveAsBlock(state!.selection!)).toBe(false)
    expect(state?.selection?.noPaint).toBe(true)
    f.canvas.discardActiveObject()
    f.addBlock(legendBlock('plain'))
    f.canvas.discardActiveObject()
    f.selectAll()
    expect(canSaveAsBlock(state!.selection!)).toBe(true)
    expect(state?.selection?.noPaint).toBe(true)
    f.change({ strokeWidth: 8 })
    expect(objectsOf(f).map((object) => object.strokeWidth)).not.toContain(8)
    // With a plain shape among them the fields are back: they change the shape.
    f.canvas.discardActiveObject()
    squareAt(f, 20, 20)
    f.canvas.discardActiveObject()
    f.selectAll()
    expect(state?.selection?.noPaint).toBeUndefined()
  })
})
