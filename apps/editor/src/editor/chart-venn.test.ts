import { describe, expect, it } from 'vitest'

import { createChart, drawChart, type ChartData } from './chart-model'
import { countsFromLists, lensArea, overlapOutline, regionCenter, vennCircles, vennSettings, type VennSettings } from './chart-venn'

const venn = (patch: Partial<VennSettings> = {}, chart: Partial<ChartData> = {}): ChartData => {
  const base = createChart('venn', 'sd', { width: 320, height: 240 }, '')
  return { ...base, ...chart, venn: { ...vennSettings(base), ...patch } }
}

describe('Venn region counts', () => {
  it('works out every region from lists of names, each name once, blanks and separators ignored', () => {
    const lists = ['TP53\nMYC\nEGFR\nTP53\nKRAS', 'MYC, EGFR; BRCA1\n\n', 'EGFR\tKRAS\tPTEN']
    expect(countsFromLists(lists, 3)).toEqual({ A: 1, B: 1, AB: 1, C: 1, AC: 1, BC: 0, ABC: 1 })
    // Two sets: the third list is left out, so KRAS is in A only.
    expect(countsFromLists(lists, 2)).toEqual({ A: 2, B: 1, AB: 2, C: 0, AC: 0, BC: 0, ABC: 0 })
  })

  it('prints each region’s count once, in its own region', () => {
    const counts = { A: 120, B: 95, AB: 34, C: 80, AC: 21, BC: 18, ABC: 12 }
    const d = drawChart(venn({ counts }))
    const printed = d.texts.filter((t) => t.role.kind === 'tick').map((t) => Number(t.text))
    expect(printed.sort((a, b) => a - b)).toEqual(Object.values(counts).sort((a, b) => a - b))
    // Set names are the groups' names, editable as group text.
    expect(d.texts.filter((t) => t.role.kind === 'group').map((t) => t.text)).toEqual(['Drug A', 'Drug B', 'Drug C'])
    // Everything stays inside the chart.
    for (const t of d.texts) expect(t.y).toBeLessThanOrEqual(240)
  })
})

describe('Venn circles', () => {
  it('makes two proportional circles whose areas and overlap match the counts', () => {
    const counts = { A: 60, B: 10, AB: 30 }
    const [a, b] = vennCircles(2, counts, true)
    if (!a || !b) throw new Error('two circles')
    // Areas in the ratio of the sets' sizes (90 : 40), the overlap 30 of 90.
    expect((a.r / b.r) ** 2).toBeCloseTo(90 / 40, 9)
    const overlap = lensArea(a.r, b.r, Math.hypot(b.x - a.x, b.y - a.y))
    expect(overlap / (Math.PI * a.r ** 2)).toBeCloseTo(30 / 90, 6)
    // Nothing shared: apart. All of B in A: B inside A.
    const [c, e] = vennCircles(2, { A: 5, B: 5, AB: 0 }, true)
    expect(Math.hypot((e?.x ?? 0) - (c?.x ?? 0), 0)).toBeGreaterThan((c?.r ?? 0) + (e?.r ?? 0))
    const [big, small] = vennCircles(2, { A: 50, B: 0, AB: 20 }, true)
    expect(Math.abs((small?.x ?? 0) - (big?.x ?? 0)) + (small?.r ?? 0)).toBeLessThanOrEqual((big?.r ?? 0) + 1e-9)
  })

  it('finds a spot inside every one of the seven regions, and the triple overlap’s outline', () => {
    const circles = vennCircles(3, {}, false)
    for (const region of ['A', 'B', 'AB', 'C', 'AC', 'BC', 'ABC'] as const) {
      const spot = regionCenter(circles, region)
      expect(spot?.room, region).toBeGreaterThan(0.05)
    }
    expect(overlapOutline(circles).length).toBeGreaterThan(10)
    expect(overlapOutline([{ x: 0, y: 0, r: 1 }, { x: 3, y: 0, r: 1 }])).toEqual([])
  })

  it('draws a set with 0 items as a small dot kept apart from the other circle, with its name', () => {
    const counts = { A: 100, B: 0, AB: 0, C: 0, AC: 0, BC: 0, ABC: 0 }
    const [a, b] = vennCircles(2, counts, true)
    expect(b!.r).toBeLessThan(a!.r / 10)
    // Apart: no overlap at all.
    expect(Math.hypot(b!.x - a!.x, b!.y - a!.y)).toBeGreaterThan(a!.r + b!.r)
    const mirrored = vennCircles(2, { ...counts, A: 0, B: 100 }, true)
    expect(mirrored[0]!.r).toBeLessThan(mirrored[1]!.r / 10)
    const d = drawChart(venn({ sets: 2, proportional: true, counts }, { groups: [{ name: 'Big', values: [] }, { name: 'Empty', values: [] }] }))
    expect(d.texts.filter((t) => t.role.kind === 'group').map((t) => t.text)).toEqual(['Big', 'Empty'])
    // No "0" count and no overlap fill.
    expect(d.texts.filter((t) => t.role.kind === 'tick').map((t) => t.text)).toEqual(['100'])
    expect(d.polygons).toHaveLength(2)
  })
})
