import { describe, expect, it } from 'vitest'

import { distValueAxis, histogramBins, ksNote, wholeCountAxis } from './chart-dist-plots'
import { createChart, drawChart, type ChartData } from './chart-model'

const size = { width: 360, height: 260 }
const withGroups = (kind: ChartData['kind'], groups: number[][]): ChartData => ({ ...createChart(kind, 'sd', size, ''), groups: groups.map((values, i) => ({ name: `G${i + 1}`, values })), legend: false })

describe('distribution charts', () => {
  it('histogram: shared bins of a typed width, one bar per filled bin, as percent of each group', () => {
    const chart = withGroups('histogram', [[1, 2, 2, 3], [2, 2]])
    const one = { ...chart, groups: chart.groups.slice(0, 1), dist: { ...chart.dist!, binWidth: 1, histValues: 'percent' as const } }
    expect(histogramBins(one)).toEqual({ start: 1, width: 1, count: 3 })
    const bars = drawChart(one).polygons
    expect(bars).toHaveLength(3)
    // 25 %, 50 %, 25 %: the middle bar twice as tall as the others.
    const heights = bars.map((b) => Math.abs(b.points[0]!.y - b.points[1]!.y))
    expect(heights[1]! / heights[0]!).toBeCloseTo(2, 5)
    // Two groups overlaid are outlines; side by side, each bin holds a bar per group.
    expect(drawChart({ ...chart, dist: { ...chart.dist!, binWidth: 1 } }).polylines).toHaveLength(2)
    expect(drawChart({ ...chart, dist: { ...chart.dist!, binWidth: 1, histLayout: 'side' } }).polygons).toHaveLength(4)
  })

  it('histogram: the Count axis only labels whole numbers, even when the tallest bar is small (BIO-275)', () => {
    const labels = (groups: number[][]) => drawChart(withGroups('histogram', groups)).texts.filter((t) => t.role.kind === 'tick' && t.anchor === 'end').map((t) => t.text)
    for (const data of [[[-5, -3, -3, -1, 0, 2]], [[4]], [[1, 2, 2, 3, 3, 3, 4, 4, 5]], [Array.from({ length: 37 }, (_, i) => i % 3)]]) {
      const ticks = labels(data)
      expect(ticks.length).toBeGreaterThan(1)
      for (const tick of ticks) expect(Number.isInteger(Number(tick)), `${tick} in ${JSON.stringify(data)}`).toBe(true)
    }
    expect(wholeCountAxis(2, 5).ticks).toEqual([0, 1, 2])
    expect(wholeCountAxis(1, 5).ticks).toEqual([0, 1])
    expect(wholeCountAxis(7, 5).ticks).toEqual([0, 2, 4, 6, 8])
    expect(wholeCountAxis(43, 5).ticks).toEqual([0, 10, 20, 30, 40, 50])
  })

  it('cumulative distribution: a staircase per group from 0 to 1 and the KS test under the chart', () => {
    const chart = withGroups('ecdf', [[1, 2, 3], [4, 5, 6]])
    const d = drawChart(chart)
    expect(d.polylines).toHaveLength(2)
    const ys = d.polylines[0]!.points.map((p) => p.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(d.plot.height, 5)
    expect(ksNote(chart)).toBe('Kolmogorov–Smirnov test, D = 1, p = 0.100 (exact).')
    expect(d.texts.some((t) => t.role.kind === 'stats')).toBe(true)
    expect(ksNote({ ...chart, dist: { ...chart.dist!, ksTest: false } })).toBeUndefined()
    // Three groups: every pair, Bonferroni-corrected.
    expect(ksNote(withGroups('ecdf', [[1, 2, 3], [4, 5, 6], [7, 8, 9]]))).toContain('Bonferroni')
  })

  it('ridgeline: one curve per group, top row first, rising higher with more overlap', () => {
    const chart = withGroups('ridgeline', [[1, 2, 2.5, 3], [3, 4, 4.5, 5], [5, 6, 7]])
    const peak = (c: ChartData) => drawChart(c).polygons.map((p) => Math.min(...p.points.map((pt) => pt.y)))
    const low = peak({ ...chart, dist: { ...chart.dist!, overlap: 0 } })
    expect(low).toHaveLength(3)
    expect(low[0]!).toBeLessThan(low[1]!)
    expect(drawChart(chart).texts.filter((t) => t.role.kind === 'group').map((t) => t.text)).toEqual(['G1', 'G2', 'G3'])
    const baseline = (c: ChartData, i: number) => drawChart(c).polygons[i]!.points[0]!.y
    const rise = (c: ChartData) => baseline(c, 2) - peak(c)[2]!
    expect(rise({ ...chart, dist: { ...chart.dist!, overlap: 1 } })).toBeGreaterThan(rise({ ...chart, dist: { ...chart.dist!, overlap: 0 } }))
  })

  it('the value axis follows the typed y range and keeps positive data at zero or above', () => {
    const chart = withGroups('ridgeline', [[0.1, 0.2, 0.3, 5]])
    expect(distValueAxis(chart).min).toBeGreaterThanOrEqual(0)
    expect(distValueAxis({ ...chart, yMin: -1, yMax: 10 })).toMatchObject({ min: -1, max: 10 })
  })
})
