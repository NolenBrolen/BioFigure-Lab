// @vitest-environment jsdom
import '../test/canvas-stub'

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { FabricObject, IText } from 'fabric'
import { afterEach, describe, expect, it, vi } from 'vitest'

// jsdom has no Path2D; arrows draw with it.
globalThis.Path2D ??= class {} as unknown as typeof Path2D

import { ChartObject } from '../editor/ChartObject'
import { ContentSpace } from '../editor/content-space'
import { FigureCanvas, idOf } from '../editor/FigureCanvas'
import { GridBlock } from '../editor/grid-block'
import { IconSpace } from '../editor/icon-space'
import { PanelBlock, withDescendants } from '../editor/panel-block'
import { SequenceBlock } from '../editor/sequence-block'
import { buildFigure } from './figure-builder'

// The icon library is a separate download (`npm run icons`), so the two icons the blocks are filled with load the plain
// test drawing instead. Every other id still goes to the real library, so an unknown icon stays unknown.
const testIcon = vi.hoisted(() => ({ svg: '', ids: ['cells/t-cell-simple-flat', 'cells/b-cell-simple-flat'] }))
vi.mock('../editor/icon-library', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../editor/icon-library')>()
  return { ...actual, loadIconSvg: (id: string) => (testIcon.ids.includes(id) ? Promise.resolve(testIcon.svg) : actual.loadIconSvg(id)) }
})
testIcon.svg = readFileSync(join(import.meta.dirname, '..', 'test', 'fixtures', 'test-cell.svg'), 'utf8')

type Labeled = FabricObject & { label?: { text: string }; figureId?: string }
type Arrow = FabricObject & { attachStart?: string; attachEnd?: string; pagePoints: () => { x: number; y: number }[] }

let figure: FigureCanvas | undefined
afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

async function disposeFigure() {
  await figure?.dispose()
  figure = undefined
}

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 600, height: 400 })
  return figure
}

it('writes marked-up text as real character styles', async () => {
  const f = makeFigure()
  await buildFigure(f, { name: 't', objects: [{ type: 'text', x: 10, y: 10, text: 'Ca^{2+} *TP53*' }] })
  const text = f.canvas.getObjects()[0] as IText
  expect(text.text).toBe('Ca2+ TP53')
  // "2" is a superscript: smaller and lifted; "T" is italic.
  expect(text.getStyleAtPosition(2)).toMatchObject({ script: 'super' })
  expect(text.getStyleAtPosition(2).deltaY).toBeLessThan(0)
  expect(text.getStyleAtPosition(5)).toMatchObject({ fontStyle: 'italic' })
  expect(text.getStyleAtPosition(0)).not.toHaveProperty('script')
})

it('keeps the text inside its shape, and attaches arrows to the objects by id', async () => {
  const f = makeFigure()
  await buildFigure(f, {
    name: 't',
    objects: [
      { type: 'shape', id: 'a', kind: 'rounded', x: 20, y: 20, width: 100, height: 50, text: 'Day 0' },
      { type: 'shape', id: 'b', kind: 'ellipse', x: 300, y: 20, width: 100, height: 50 },
      { type: 'arrow', from: 'a', to: 'b', preset: 'inhibition' },
    ],
  })
  const [a, b, arrow] = f.canvas.getObjects() as [Labeled, FabricObject & Labeled, Arrow]
  expect(a.label?.text).toBe('Day 0')
  expect(arrow.attachStart).toBe(a.figureId)
  expect(arrow.attachEnd).toBe(b.figureId)
  const [start, end] = arrow.pagePoints()
  expect(start?.x).toBeGreaterThan(120)
  expect(end?.x).toBeLessThan(300)
})

it('says clearly when an icon id is not in the library', async () => {
  const f = makeFigure()
  await expect(buildFigure(f, { name: 't', objects: [{ type: 'icon', id: 'x', icon: 'cells/nope', cx: 50, cy: 50, width: 40 }] })).rejects.toThrow(/Unknown icon "cells\/nope"/)
})

it('passes coloredBrackets through to the chart, so the dots at the bracket feet can be switched off', async () => {
  const f = makeFigure()
  const groups = [{ name: 'A', values: [1, 2, 3, 4] }, { name: 'B', values: [5, 6, 7, 8] }]
  const chart = { type: 'chart' as const, kind: 'dots-bars' as const, x: 10, y: 10, width: 200, height: 150, test: 'ttest' as const, groups }
  await buildFigure(f, { name: 't', objects: [chart, { ...chart, x: 250, coloredBrackets: false }] })
  const [on, off] = f.canvas.getObjects() as unknown as { chart: { coloredBrackets: boolean } }[]
  expect(on?.chart.coloredBrackets).toBe(true)
  expect(off?.chart.coloredBrackets).toBe(false)
})

describe('blocks', () => {
  it('places a real sequence block whose steps are its contents, and attaches arrows to them', async () => {
    const f = makeFigure()
    await buildFigure(f, {
      name: 't',
      objects: [
        { type: 'block', kind: 'sequence', id: 'seq', style: 'cards', x: 20, y: 20, labels: ['One', 'Two'], contents: [{ icon: 'cells/t-cell-simple-flat', id: 'first' }, 'cells/b-cell-simple-flat'] },
        { type: 'shape', id: 'note', kind: 'rounded', x: 20, y: 300, width: 80, height: 30 },
        { type: 'arrow', from: 'first', to: 'note' },
      ],
    })
    const objects = f.canvas.getObjects() as (FabricObject & { panelId?: string })[]
    const block = objects.find((object) => object instanceof SequenceBlock)
    if (!block) throw new Error('no sequence block was placed')
    // Both steps are filled framed icons pointing at the block (not empty spaces), so they move with it.
    const steps = objects.filter((object) => object.panelId === idOf(block))
    expect(steps.map((step) => step.constructor.name).sort()).toEqual(['IconCard', 'IconCard'])
    expect(objects.some((object) => object instanceof IconSpace)).toBe(false)
    const before = steps.map((step) => step.left)
    for (const object of withDescendants([block], objects)) object.set({ left: object.left + 50 })
    expect(steps.map((step) => step.left)).toEqual(before.map((left) => left + 50))
    const arrow = objects.find((object) => 'attachStart' in object) as unknown as { attachStart?: string }
    const first = steps.find((step) => step.left === (before[0] ?? 0) + 50)
    expect(first).toBeDefined()
    expect(arrow.attachStart).toBe(first && idOf(first))
  })

  it('fills a figure grid cell with a chart that belongs to the grid, and objects can sit `in` a panel', async () => {
    const f = makeFigure()
    await buildFigure(f, {
      name: 't',
      objects: [
        { type: 'block', kind: 'grid', id: 'grid', layout: 'two', x: 20, y: 20, width: 400, height: 150, contents: [{ chart: { kind: 'bar', groups: [{ name: 'A', values: [1, 2] }] } }] },
        { type: 'block', kind: 'panel', id: 'panel', x: 20, y: 220, width: 200, height: 120, title: 'Held' },
        { type: 'text', in: 'panel', x: 40, y: 260, text: 'inside' },
      ],
    })
    const objects = f.canvas.getObjects() as (FabricObject & { panelId?: string })[]
    const grid = objects.find((object) => object instanceof GridBlock)
    if (!grid) throw new Error('no grid was placed')
    expect((objects.find((object) => object instanceof ChartObject) as (FabricObject & { panelId?: string }) | undefined)?.panelId).toBe(idOf(grid))
    // The second cell stays an empty chart space.
    expect(objects.filter((object) => object instanceof ContentSpace)).toHaveLength(1)
    const panel = objects.find((object) => object instanceof PanelBlock && !(object instanceof GridBlock))
    if (!panel) throw new Error('no panel was placed')
    expect(objects.find((object) => object.type.toLowerCase().includes('text'))?.panelId).toBe(idOf(panel))
  })

  it('says which item does not fit: an unknown icon, or more contents than spaces', async () => {
    await expect(buildFigure(makeFigure(), { name: 't', objects: [{ type: 'block', kind: 'sequence', x: 0, y: 0, steps: 2, contents: ['cells/nope'] }] })).rejects.toThrow(/contents\[0\]: unknown icon "cells\/nope"/)
    await disposeFigure()
    await expect(buildFigure(makeFigure(), { name: 't', objects: [{ type: 'block', kind: 'comparison', x: 0, y: 0, contents: ['cells/t-cell-simple-flat', 'cells/t-cell-simple-flat', 'cells/t-cell-simple-flat'] }] })).rejects.toThrow(/has 2 spaces to fill, but "contents" has 3 items/)
  })
})
