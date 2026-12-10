import { FUZZ } from '@biofigure-lab/uploads/fuzz-settings'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { mergeFigure, type MergeState, type SlideRef } from './merge'
import { mergeSlideCanvas } from './merge-slide'


type SlideEdit = 'keep' | 'change' | 'delete'
type SideEdits = { slides: SlideEdit[]; added: number; reorder: boolean; name: boolean; page: boolean; deleted: boolean }

const sideEdits = (count: number): fc.Arbitrary<SideEdits> =>
  fc.record({
    slides: fc.array(fc.constantFrom<SlideEdit>('keep', 'keep', 'change', 'delete'), { minLength: count, maxLength: count }),
    added: fc.nat({ max: 2 }),
    reorder: fc.boolean(),
    name: fc.boolean(),
    page: fc.boolean(),
    deleted: fc.boolean(),
  })

function sideOf(base: MergeState, edits: SideEdits, side: 'L' | 'R', shuffle: number[]): MergeState {
  let slides: SlideRef[] = base.slides.flatMap((s, i) => (edits.slides[i] === 'delete' ? [] : [{ id: s.id, hash: edits.slides[i] === 'change' ? `${s.hash}+${side}` : s.hash }]))
  if (edits.reorder) slides = shuffle.map((i) => slides[i % Math.max(slides.length, 1)]).filter((s, i, all): s is SlideRef => s !== undefined && all.indexOf(s) === i)
  for (let n = 0; n < edits.added; n++) slides.splice(Math.min(n, slides.length), 0, { id: `new-${side}${n}`, hash: `new-${side}${n}` })
  if (slides.length === 0) slides = [{ id: `new-${side}-last`, hash: `new-${side}-last` }]
  return {
    name: edits.name ? `${base.name} ${side}` : base.name,
    page: edits.page ? { side } : base.page,
    deletedAt: edits.deleted ? (side === 'L' ? 1 : 2) : base.deletedAt,
    slides,
  }
}

const figures = fc
  .integer({ min: 1, max: 5 })
  .chain((count) => fc.tuple(fc.constant(count), sideEdits(count), sideEdits(count), fc.array(fc.nat({ max: 6 }), { minLength: 6, maxLength: 6 }), fc.array(fc.nat({ max: 6 }), { minLength: 6, maxLength: 6 }), fc.boolean()))
  .map(([count, l, r, ls, rs, firstSync]) => {
    const base: MergeState = { name: 'Cells', page: { a: 1 }, deletedAt: null, slides: Array.from({ length: count }, (_, i) => ({ id: `s${i}`, hash: `h${i}` })) }
    return { base: firstSync ? undefined : base, local: sideOf(base, l, 'L', ls), remote: sideOf(base, r, 'R', rs) }
  })

function changed(base: MergeState | undefined, side: MergeState): Map<string, string> {
  const was = new Map(base?.slides.map((s) => [s.id, s.hash]))
  return new Map(side.slides.filter((s) => was.get(s.id) !== s.hash).map((s) => [s.id, s.hash]))
}

describe('merging a figure changed on two sides at random', () => {
  it('keeps every edit from both sides, drops only untouched slides deleted on one side, and never repeats a slide', () => {
    let n = 0
    fc.assert(
      fc.property(figures, ({ base, local, remote }) => {
        const result = mergeFigure(base, local, remote, () => `copy${++n}`)
        const ids = result.slides.map((s) => s.id)
        expect(new Set(ids).size, `slides ${ids.join(', ')}`).toBe(ids.length)
        expect(result.slides.length).toBeGreaterThan(0)

        const hashes = (id: string) => result.slides.filter((s) => s.id === id || s.copyOf === id).map((s) => s.hash)
        for (const [id, hash] of changed(base, local)) expect(hashes(id), `this device's edit of ${id}`).toContain(hash)
        for (const [id, hash] of changed(base, remote)) expect(hashes(id), `the server's edit of ${id}`).toContain(hash)

        if (base) {
          const localHas = new Map(local.slides.map((s) => [s.id, s.hash]))
          const remoteHas = new Map(remote.slides.map((s) => [s.id, s.hash]))
          const was = new Map(base.slides.map((s) => [s.id, s.hash]))
          const goneOnOneSide = (id: string) => (!localHas.has(id) && remoteHas.get(id) === was.get(id)) || (!remoteHas.has(id) && localHas.get(id) === was.get(id))
          if ([...localHas.keys(), ...remoteHas.keys()].every((id) => was.has(id) && goneOnOneSide(id))) {
            expect(result.slides.map((s) => [s.id, s.hash])).toEqual(remote.slides.map((s) => [s.id, s.hash]))
            return
          }
          for (const { id, hash } of base.slides) {
            const here = localHas.get(id)
            const there = remoteHas.get(id)
            if (here === hash && there === hash) expect(hashes(id)).toEqual([hash])
            if ((here === undefined && there === hash) || (there === undefined && here === hash)) expect(ids).not.toContain(id)
          }
          const sameAs = (a: MergeState) => ({ name: a.name, page: a.page, deletedAt: a.deletedAt, slides: a.slides.map((s) => [s.id, s.hash]) })
          const got = { name: result.name, page: result.page, deletedAt: result.deletedAt, slides: result.slides.map((s) => [s.id, s.hash]) }
          if (JSON.stringify(sameAs(local)) === JSON.stringify(sameAs(base))) expect(got).toEqual(sameAs(remote))
          else if (JSON.stringify(sameAs(remote)) === JSON.stringify(sameAs(base))) expect(got).toEqual(sameAs(local))
        }

        result.slides.forEach((s, i) => {
          if (s.copyOf === undefined) return
          expect(result.slides[i - 1]?.id).toBe(s.copyOf)
          expect(result.clashes).toContain(s.copyOf)
          expect(s.hash).toBe(local.slides.find((l) => l.id === s.copyOf)?.hash)
        })
      }),
      FUZZ,
    )
  })
})


type Obj = { figureId: string; type: string; v: string; objects?: Obj[] }
type ObjEdit = 'keep' | 'change' | 'delete'
type CanvasEdits = { objects: ObjEdit[]; added: number; reorder: boolean; background: boolean; letters: boolean }

const canvasEdits = (count: number): fc.Arbitrary<CanvasEdits> =>
  fc.record({
    objects: fc.array(fc.constantFrom<ObjEdit>('keep', 'keep', 'change', 'delete'), { minLength: count, maxLength: count }),
    added: fc.nat({ max: 2 }),
    reorder: fc.boolean(),
    background: fc.boolean(),
    letters: fc.boolean(),
  })

const baseObjects = (count: number, grouped: boolean[]): Obj[] =>
  Array.from({ length: count }, (_, i) => (grouped[i] ? { figureId: `o${i}`, type: 'group', v: 'b', objects: [{ figureId: `o${i}a`, type: 'rect', v: 'b' }] } : { figureId: `o${i}`, type: 'rect', v: 'b' }))

function canvasOf(base: Record<string, unknown>, edits: CanvasEdits, side: 'L' | 'R', rotate: number): Record<string, unknown> {
  const objects = (base.objects as Obj[]).flatMap((o, i) => (edits.objects[i] === 'delete' ? [] : [edits.objects[i] === 'change' ? { ...o, v: `${o.v}+${side}` } : o]))
  const order = edits.reorder && objects.length > 1 ? [...objects.slice(rotate % objects.length), ...objects.slice(0, rotate % objects.length)] : objects
  for (let n = 0; n < edits.added; n++) order.splice(Math.min(n * 2, order.length), 0, { figureId: `new-${side}${n}`, type: 'rect', v: side })
  return {
    ...base,
    objects: order,
    ...(edits.background && { background: side }),
    ...(edits.letters && { letters: { start: side } }),
  }
}

const slides = fc
  .integer({ min: 0, max: 5 })
  .chain((count) => fc.tuple(fc.constant(count), fc.array(fc.boolean(), { minLength: count, maxLength: count }), canvasEdits(count), canvasEdits(count), fc.nat({ max: 5 }), fc.nat({ max: 5 })))
  .map(([count, grouped, l, r, lr, rr]) => {
    const base = { version: '7', background: '#fff', objects: baseObjects(count, grouped) }
    return { base, local: canvasOf(base, l, 'L', lr), remote: canvasOf(base, r, 'R', rr), edits: { l, r } }
  })

const objectsById = (canvas: Record<string, unknown>) => new Map((canvas.objects as Obj[]).map((o) => [o.figureId, JSON.stringify(o)]))

describe('merging one slide changed on two sides at random, object by object', () => {
  it('keeps each side\'s changed and added objects, drops only untouched ones deleted on one side, and agrees whichever side is which', () => {
    fc.assert(
      fc.property(slides, ({ base, local, remote, edits }) => {
        const [b, l, r] = [base, local, remote].map((c) => JSON.stringify(c)) as [string, string, string]
        const result = mergeSlideCanvas(b, l, r)
        const swapped = mergeSlideCanvas(b, r, l)

        const both = edits.l.objects.some((e, i) => e === 'change' && edits.r.objects[i] === 'change')
        const settings = (edits.l.background && edits.r.background) || (edits.l.letters && edits.r.letters)
        if (!both && !settings && !edits.l.reorder && !edits.r.reorder) expect(result, 'merged').not.toBeNull()
        if (result === null) {
          expect(swapped, 'whichever side is which').toBeNull()
          return
        }
        expect(result.canvas).toBeDefined()
        const merged = JSON.parse(result.canvas!) as Record<string, unknown>
        const got = objectsById(merged)
        expect(got.size, 'no object twice').toBe((merged.objects as Obj[]).length)

        const was = objectsById(base)
        const here = objectsById(local)
        const there = objectsById(remote)
        for (const id of new Set([...was.keys(), ...here.keys(), ...there.keys()])) {
          const [w, h, t] = [was.get(id), here.get(id), there.get(id)]
          if (h !== undefined && h !== w && t === w) expect(got.get(id), `this device's ${id}`).toBe(h)
          if (t !== undefined && t !== w && h === w) expect(got.get(id), `the server's ${id}`).toBe(t)
          if (h === undefined && w !== undefined && t !== undefined && t !== w) expect(got.get(id)).toBe(t)
          if (t === undefined && w !== undefined && h !== undefined && h !== w) expect(got.get(id)).toBe(h)
          if (w !== undefined && ((h === undefined && t === w) || (t === undefined && h === w))) expect(got.has(id)).toBe(false)
          if (w !== undefined && h === w && t === w) expect(got.get(id)).toBe(w)
        }

        expect(swapped).not.toBeNull()
        const other = JSON.parse(swapped!.canvas!) as Record<string, unknown>
        expect(new Map([...objectsById(other)].sort())).toEqual(new Map([...got].sort()))
        expect({ ...other, objects: undefined }).toEqual({ ...merged, objects: undefined })
      }),
      FUZZ,
    )
  })

  it('takes the other side\'s slide as it is when one side changed nothing', () => {
    fc.assert(
      fc.property(slides, ({ base, remote }) => {
        const [b, r] = [JSON.stringify(base), JSON.stringify(remote)]
        expect(mergeSlideCanvas(b, b, r)).toEqual({ canvas: r })
        expect(mergeSlideCanvas(b, r, b)).toEqual({ canvas: r })
      }),
      FUZZ,
    )
  })
})
