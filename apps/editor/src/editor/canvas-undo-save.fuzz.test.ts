// @vitest-environment jsdom
import '../test/canvas-stub'

import { fuzz } from '@biofigure-lab/uploads/fuzz-settings'
import { ActiveSelection } from 'fabric'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { CHART_KINDS } from '../debug/figure-spec'
import type { AlignEdge, Axis } from './arrange'
import { createChart } from './chart-model'
import { FigureCanvas } from './FigureCanvas'
import type { History } from './history'

globalThis.Path2D ??= class {} as unknown as typeof Path2D

const settle = () => new Promise((resolve) => setTimeout(resolve))

type Op =
  | { kind: 'rect' | 'ellipse' | 'text'; x: number; y: number }
  | { kind: 'arrow'; x: number; y: number }
  | { kind: 'chart'; chart: number; x: number; y: number }
  | { kind: 'table' }
  | { kind: 'pick'; which: number[] }
  | { kind: 'group' | 'ungroup' | 'delete' | 'duplicate' | 'copy-paste' | 'lock' | 'undo' | 'redo' }
  | { kind: 'arrange'; where: 'front' | 'back' | 'forward' | 'backward' }
  | { kind: 'flip'; axis: 'horizontal' | 'vertical' }
  | { kind: 'align'; edge: AlignEdge }
  | { kind: 'nudge'; dx: -1 | 0 | 1; dy: -1 | 0 | 1; large: boolean }
  | { kind: 'distribute'; axis: Axis }

const spot = { x: fc.integer({ min: 0, max: 900 }), y: fc.integer({ min: 0, max: 700 }) }
const op: fc.Arbitrary<Op> = fc.oneof(
  { arbitrary: fc.record({ kind: fc.constantFrom('rect' as const, 'ellipse' as const, 'text' as const, 'arrow' as const), ...spot }), weight: 4 },
  { arbitrary: fc.record({ kind: fc.constant('chart' as const), chart: fc.nat({ max: CHART_KINDS.length - 1 }), ...spot }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('table' as const) }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('pick' as const), which: fc.uniqueArray(fc.nat({ max: 7 }), { maxLength: 4 }) }), weight: 5 },
  { arbitrary: fc.record({ kind: fc.constantFrom('group' as const, 'ungroup' as const, 'delete' as const, 'duplicate' as const, 'copy-paste' as const, 'lock' as const) }), weight: 4 },
  { arbitrary: fc.record({ kind: fc.constantFrom('undo' as const, 'redo' as const) }), weight: 3 },
  { arbitrary: fc.record({ kind: fc.constant('arrange' as const), where: fc.constantFrom('front' as const, 'back' as const, 'forward' as const, 'backward' as const) }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('flip' as const), axis: fc.constantFrom('horizontal' as const, 'vertical' as const) }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('align' as const), edge: fc.constantFrom<AlignEdge>('left', 'center', 'right', 'top', 'middle', 'bottom') }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('nudge' as const), dx: fc.constantFrom(-1 as const, 0 as const, 1 as const), dy: fc.constantFrom(-1 as const, 0 as const, 1 as const), large: fc.boolean() }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('distribute' as const), axis: fc.constantFrom<Axis>('horizontal', 'vertical') }), weight: 1 },
)

const PAGE = { width: 1000, height: 800 }

function makeFigure(saved?: string): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  return new FigureCanvas(element, PAGE, saved)
}

const historyOf = (f: FigureCanvas) => (f as unknown as { history: History }).history

async function apply(f: FigureCanvas, o: Op): Promise<void> {
  const style = { fill: '#56b4e9', stroke: '#1f2937', strokeWidth: 2 }
  switch (o.kind) {
    case 'rect':
      f.addShape({ kind: 'rectangle', left: o.x, top: o.y, width: 80, height: 50, ...style })
      break
    case 'ellipse':
      f.addShape({ kind: 'ellipse', left: o.x, top: o.y, rx: 40, ry: 25, ...style })
      break
    case 'text':
      f.addShape({ kind: 'text', left: o.x, top: o.y, text: 'IL-6 µg/ml', fontSize: 24, fill: '#1f2937' })
      break
    case 'arrow':
      f.addShape({ kind: 'line', points: [o.x, o.y, o.x + 90, o.y + 40], stroke: '#1f2937', strokeWidth: 2 })
      break
    case 'chart':
      f.addChart(createChart(CHART_KINDS[o.chart]!, 'sd'), { x: o.x, y: o.y })
      break
    case 'table':
      f.addTable()
      break
    case 'pick': {
      const objects = f.canvas.getObjects()
      const picked = [...new Set(o.which.map((i) => objects[i % Math.max(objects.length, 1)]))].filter((x) => x !== undefined)
      f.canvas.discardActiveObject()
      if (picked.length === 1) f.canvas.setActiveObject(picked[0]!)
      else if (picked.length > 1) f.canvas.setActiveObject(new ActiveSelection(picked, { canvas: f.canvas }))
      break
    }
    case 'group':
      f.group()
      break
    case 'ungroup':
      f.ungroup()
      break
    case 'delete':
      f.deleteSelection()
      break
    case 'duplicate':
      await f.duplicate()
      break
    case 'copy-paste':
      await f.copy()
      await f.paste()
      break
    case 'lock':
      f.toggleLock()
      break
    case 'undo':
      f.undo()
      await f.whenRestored()
      break
    case 'redo':
      f.redo()
      await f.whenRestored()
      break
    case 'arrange':
      f.arrange(o.where)
      break
    case 'flip':
      f.flip(o.axis)
      break
    case 'align':
      f.align(o.edge)
      break
    case 'nudge':
      f.nudge(o.dx, o.dy, o.large)
      break
    case 'distribute':
      f.distribute(o.axis)
      break
  }
  await settle()
}

async function contents(f: FigureCanvas): Promise<string> {
  const active = f.canvas.getActiveObject()
  f.canvas.discardActiveObject()
  const text = f.serialize()
  if (active instanceof ActiveSelection) f.canvas.setActiveObject(new ActiveSelection(active.getObjects(), { canvas: f.canvas }))
  else if (active) f.canvas.setActiveObject(active)
  await settle()
  return text
}

const RUNS = fuzz(20)

describe('a figure edited at random', () => {
  it('takes each change back with Undo and brings it back with Redo, and opens again as it was saved', { timeout: RUNS.numRuns * 5_000 }, async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(op, { minLength: 1, maxLength: 14 }), async (ops) => {
        const f = makeFigure()
        const reopened: FigureCanvas[] = []
        try {
          await settle()
          const empty = await contents(f)
          for (const o of ops) {
            await apply(f, o)
            const now = await contents(f)
            expect(historyOf(f).current, `after ${o.kind}`).toBe(now)
          }

          const last = await contents(f)
          let back = 0
          while (historyOf(f).canUndo) {
            f.undo()
            await f.whenRestored()
            back++
          }
          expect(await contents(f)).toBe(empty)
          for (; back > 0; back--) {
            f.redo()
            await f.whenRestored()
          }
          await settle()
          expect(await contents(f)).toBe(last)

          const copy = makeFigure(last)
          reopened.push(copy)
          await settle()
          await settle()
          expect(await contents(copy)).toBe(last)
        } finally {
          await f.dispose()
          for (const copy of reopened) await copy.dispose()
        }
      }),
      RUNS,
    )
  })
})
