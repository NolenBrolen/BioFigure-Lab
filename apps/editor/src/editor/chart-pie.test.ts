import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, textBox, type ChartData, type ChartText } from './chart-model'
import { pieSlices, roundedPercents, spreadLabels, type PieSettings } from './chart-pie'

const pie = (kind: 'pie' | 'donut', patch: Partial<ChartData> = {}, settings: Partial<PieSettings> = {}): ChartData => {
  const chart = createChart(kind, 'none', { width: 360, height: 260 }, '')
  return { ...chart, ...patch, pie: { ...chart.pie!, ...settings } }
}
const slices = (...values: (number | null)[]) => values.map((v, i) => ({ name: `Slice ${i + 1}`, values: [v] }))
const overlaps = (a: ChartText, b: ChartText) => {
  const p = textBox(a, (t, s) => t.length * s * 0.55)
  const q = textBox(b, (t, s) => t.length * s * 0.55)
  return p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height
}

describe('pie and donut charts', () => {
  it('cuts the circle by each slice’s share, clockwise from the top, skipping empty and negative groups', () => {
    const chart = pie('pie', { groups: [...slices(1, 3, null, -2), { name: 'Two values', values: [2, 6] }] })
    const s = pieSlices(chart)
    // A group with several values counts its mean (4 here).
    expect(s.map((sl) => sl.value)).toEqual([1, 3, 4])
    expect(s[0]!.start).toBe(0)
    expect(s[0]!.end).toBeCloseTo((Math.PI * 2) / 8, 9)
    expect(s.at(-1)!.end).toBe(Math.PI * 2)
    s.slice(1).forEach((sl, i) => expect(sl.start).toBe(s[i]!.end))
    expect(pieSlices(pie('pie', { groups: slices(1, 3, 2) }, { order: 'largest' })).map((sl) => sl.value)).toEqual([3, 2, 1])
  })

  it('rounds the percentages so they always add up to 100', () => {
    expect(roundedPercents([1, 1, 1])).toEqual([34, 33, 33])
    expect(roundedPercents([92, 51, 28, 41]).reduce((a, b) => a + b, 0)).toBe(100)
    // A sliver under 1% keeps one decimal rather than reading 0%.
    const fine = roundedPercents([995, 4, 1])
    expect(fine.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9)
    expect(fine[2]).toBe(0.1)
  })

  it('pushes one side’s labels apart without overlap and keeps them inside the room', () => {
    const placed = spreadLabels([0, 1, 2, 3].map((slice) => ({ slice, want: 50, height: 10 })), 0, 100, 2)!
    const ys = placed.map((l) => l.y).sort((a, b) => a - b)
    ys.slice(1).forEach((y, i) => expect(y - ys[i]!).toBeGreaterThanOrEqual(12 - 1e-9))
    expect(ys[0]! - 5).toBeGreaterThanOrEqual(0)
    expect(ys.at(-1)! + 5).toBeLessThanOrEqual(100)
    expect(spreadLabels([0, 1, 2].map((slice) => ({ slice, want: 50, height: 40 })), 0, 100, 2)).toBeUndefined()
  })

  it('never draws outside labels over each other or past the chart, even with many thin slices', () => {
    const chart = pie('pie', { groups: slices(60, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 30), width: 300, height: 180 })
    const d = drawChart(chart)
    const labels = d.texts.filter((t) => t.role.kind === 'group' || t.role.kind === 'tick')
    expect(labels.length).toBeGreaterThan(4)
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) expect(overlaps(labels[i]!, labels[j]!)).toBe(false)
    for (const t of labels) {
      const box = textBox(t, (x, s) => x.length * s * 0.55)
      expect(box.y).toBeGreaterThanOrEqual(-1e-6)
      expect(box.y + box.height).toBeLessThanOrEqual(chart.height + 1e-6)
    }
    expect(d.polylines.length).toBe(labels.filter((t) => t.role.kind === 'tick').length)
  })

  it('moves an inside label that does not fit its slice outside, with a leader line', () => {
    const d = drawChart(pie('pie', { groups: slices(97, 2, 1) }, { labels: 'inside' }))
    // The big slice keeps its label inside; the two slivers get theirs beside the circle.
    expect(d.polylines).toHaveLength(2)
    expect(d.texts.filter((t) => t.role.kind === 'tick').map((t) => t.text).sort()).toEqual(['1%', '2%', '97%'])
  })

  it('draws a donut as rings with the total in the hole, and exports clean SVG', () => {
    const chart = pie('donut')
    const d = drawChart(chart)
    expect(d.polygons).toHaveLength(4)
    expect(d.texts.some((t) => t.text === 'n = 212')).toBe(true)
    expect(drawChart(pie('donut', {}, { total: false })).texts.some((t) => t.text.startsWith('n ='))).toBe(false)
    const svg = chartSvg(chart).join('')
    expect(svg).toContain('<polygon')
    expect(svg).not.toContain('NaN')
  })

  it('shows the number of values in the donut hole, not the total of averages (BIO-273)', () => {
    // Three groups of four values: the slices are averages (about 2 each), but n counts the 12 values.
    const groups = ['A', 'B', 'C'].map((name) => ({ name, values: [1, 2, 3, 2] }))
    expect(drawChart(pie('donut', { groups })).texts.some((t) => t.text === 'n = 12')).toBe(true)
    // One value per group is a count per category: the total.
    expect(drawChart(pie('donut', { groups: slices(10, 20, 30) })).texts.some((t) => t.text === 'n = 60')).toBe(true)
  })

  it('says why it is empty when no group has a value over 0 (BIO-273)', () => {
    const d = drawChart(pie('pie', { groups: slices(0, 0, null) }))
    expect(d.polygons).toHaveLength(0)
    expect(d.texts.map((t) => t.text).join(' ')).toContain('No slice to show')
  })

  it('puts a lone slice’s label beside it, not at the bottom-left (BIO-273)', () => {
    const d = drawChart(pie('pie', { groups: slices(100) }, { labels: 'outside' }))
    const cx = d.plot.left + d.plot.width / 2
    const cy = d.plot.top + d.plot.height / 2
    const label = d.texts.find((t) => t.role.kind === 'tick')!
    expect(label.anchor).toBe('start')
    expect(label.x).toBeGreaterThan(cx + d.plot.width / 2)
    expect(Math.abs(label.y - cy)).toBeLessThan(d.plot.height / 2)
  })

  it('draws leader lines that run outward without crossing each other or the circle (BIO-273)', () => {
    const names = ['Neuron', 'Astrocyte', 'Oligodendrocyte', 'Microglia', 'Endothelial cell', 'Pericyte', 'Ependymal cell', 'Fibroblast', 'Macrophage', 'T lymphocyte', 'B lymphocyte', 'Neutrophil']
    const values = [30, 4, 3, 2, 2, 1, 1, 1, 20, 1, 3, 2]
    const chart = pie('pie', { groups: names.map((name, i) => ({ name, values: [values[i]!] })), width: 420, height: 300 })
    const d = drawChart(chart)
    const cx = d.plot.left + d.plot.width / 2
    const cy = d.plot.top + d.plot.height / 2
    const r = d.plot.width / 2
    type P = { x: number; y: number }
    const segs = d.polylines.flatMap((line, k) => line.points.slice(1).map((p, i) => ({ k, a: line.points[i]!, b: p })))
    const cross = (a: P, b: P, c: P, e: P) => {
      const o = (p: P, q: P, t: P) => (q.x - p.x) * (t.y - p.y) - (q.y - p.y) * (t.x - p.x)
      return o(a, b, c) * o(a, b, e) < -1e-9 && o(c, e, a) * o(c, e, b) < -1e-9
    }
    for (const u of segs) for (const v of segs) if (u.k < v.k) expect(cross(u.a, u.b, v.a, v.b)).toBe(false)
    // No stretch of a line runs back over the slices.
    for (const u of segs) for (const t of [0.25, 0.5, 0.75]) expect(Math.hypot(u.a.x + (u.b.x - u.a.x) * t - cx, u.a.y + (u.b.y - u.a.y) * t - cy)).toBeGreaterThanOrEqual(r - 0.5)
  })
})
