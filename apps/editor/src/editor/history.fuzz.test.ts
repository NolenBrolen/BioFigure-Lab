import { FUZZ } from '@biofigure-lab/uploads/fuzz-settings'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { History, HistoryBudget } from './history'

type Op =
  | { kind: 'push'; slide: number; size: number; key?: string; gap: number }
  | { kind: 'resize'; slide: number; size: number; page: number }
  | { kind: 'amend'; slide: number; size: number }
  | { kind: 'undo' | 'redo'; slide: number }

const MERGE_WINDOW_MS = 800
const slide = fc.nat({ max: 2 })
const size = fc.integer({ min: 1, max: 400 })

const op: fc.Arbitrary<Op> = fc.oneof(
  { arbitrary: fc.record({ kind: fc.constant('push' as const), slide, size, key: fc.option(fc.constantFrom('opacity', 'size'), { nil: undefined }), gap: fc.constantFrom(10, 100, 2000) }, { requiredKeys: ['kind', 'slide', 'size', 'gap'] }), weight: 5 },
  { arbitrary: fc.record({ kind: fc.constant('resize' as const), slide, size, page: fc.integer({ min: 50, max: 300 }) }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constant('amend' as const), slide, size }), weight: 1 },
  { arbitrary: fc.record({ kind: fc.constantFrom('undo' as const, 'redo' as const), slide }), weight: 3 },
)

const statesOf = (history: History): string[] => (history as unknown as { states: string[] }).states

type Known = { undoTo: string | undefined; key: string | undefined; time: number }

describe('undo history with random edits', () => {
  it('Undo takes back exactly the last step, Redo brings it back, and the memory budget holds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 8 }), fc.integer({ min: 500, max: 3000 }), fc.array(op, { maxLength: 40 }), (limit, budgetChars, ops) => {
        const budget = new HistoryBudget(budgetChars)
        let made = 0
        const state = (length: number) => `${++made}:`.padEnd(length + 4, 'x')
        const histories = [0, 1, 2].map(() => new History(state(10), limit, MERGE_WINDOW_MS, budget))
        const known: Known[] = histories.map(() => ({ undoTo: undefined, key: undefined, time: 0 }))
        let now = 1_000

        for (const o of ops) {
          const history = histories[o.slide]!
          const k = known[o.slide]!
          const before = history.current
          switch (o.kind) {
            case 'push': {
              now += o.gap
              const merged = o.key !== undefined && o.key === k.key && now - k.time < MERGE_WINDOW_MS && history.canUndo && !history.canRedo
              const next = state(o.size)
              history.push(next, o.key, now)
              expect(history.current).toBe(next)
              expect(history.canRedo).toBe(false)
              if (!merged) k.undoTo = before
              k.key = o.key
              k.time = now
              break
            }
            case 'resize': {
              const next = state(o.size)
              const page = { from: { width: o.page, height: o.page }, to: { width: o.page + 10, height: o.page } }
              history.pushResize(next, page)
              expect(history.undoResize).toEqual(page)
              expect(history.undo()).toBe(before)
              expect(history.redoResize).toEqual(page)
              expect(history.redo()).toBe(next)
              k.undoTo = before
              k.key = undefined
              break
            }
            case 'amend': {
              history.amend(state(o.size))
              expect(history.canRedo).toBe(false)
              k.key = undefined
              break
            }
            case 'undo': {
              const could = history.canUndo
              const got = history.undo()
              expect(got === undefined).toBe(!could)
              if (got === undefined) break
              if (k.undoTo !== undefined) expect(got).toBe(k.undoTo)
              expect(history.redo()).toBe(before)
              expect(history.undo()).toBe(got)
              k.undoTo = undefined
              k.key = undefined
              break
            }
            case 'redo': {
              const could = history.canRedo
              const got = history.redo()
              expect(got === undefined).toBe(!could)
              if (got === undefined) break
              expect(history.undo()).toBe(before)
              expect(history.redo()).toBe(got)
              k.undoTo = before
              k.key = undefined
              break
            }
          }

          const total = histories.reduce((sum, h) => sum + h.size, 0)
          expect(total <= budgetChars || histories.every((h) => !h.canForget), `${total} characters held, budget ${budgetChars}`).toBe(true)
        }

        for (const history of histories) {
          const all = statesOf(history)
          expect(all).toContain(history.current)
          expect(all.length).toBeLessThanOrEqual(limit)
          expect(new Set(all).size).toBe(all.length)
          expect(history.size).toBe(all.reduce((sum, s) => sum + s.length, 0))
        }
      }),
      FUZZ,
    )
  })
})
