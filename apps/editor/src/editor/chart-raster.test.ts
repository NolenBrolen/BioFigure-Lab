import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { rasterRows, rowLabelPlan, timeAxis, type RasterSettings } from './chart-raster'

const raster = (patch: Partial<ChartData> = {}, settings: Partial<RasterSettings> = {}): ChartData => {
  const chart = createChart('raster', 'none', { width: 360, height: 260 }, '')
  return { ...chart, referenceLines: [], ...patch, raster: { ...chart.raster!, windowFrom: null, windowTo: null, ...settings } }
}
const ticksOf = (chart: ChartData) => {
  const d = drawChart(chart)
  // Event ticks are the upright lines inside the plot that are shorter than it.
  return d.lines.filter((l) => l.x1 === l.x2 && l.y1 > d.plot.top - 0.01 && l.y2 < d.plot.top + d.plot.height - 0.01 && l.y2 - l.y1 < d.plot.height - 1)
}

describe('raster event plots', () => {
  it('starts with trials of spikes, the flash shaded and its start marked', () => {
    const chart = createChart('raster', 'none')
    expect(chart.groups.length).toBe(9)
    expect(rasterRows(chart).every((row) => row.times.length > 0)).toBe(true)
    expect(chart.raster).toMatchObject({ windowFrom: 0, windowTo: 0.5 })
    expect(chart.referenceLines[0]?.value).toBe(0)
    expect(chartSvg(chart).join('')).not.toContain('NaN')
  })

  it('draws one tick per event, each column a row from the top, skipping empty cells', () => {
    const chart = raster({ groups: [{ name: 'A', values: [0.1, null, 0.5] }, { name: 'B', values: [0.3, 0.9, null] }] })
    expect(rasterRows(chart).map((r) => r.times)).toEqual([[0.1, 0.5], [0.3, 0.9]])
    const ticks = ticksOf(chart)
    expect(ticks).toHaveLength(4)
    const rowA = ticks.filter((l) => l.y1 === ticks[0]!.y1)
    expect(rowA).toHaveLength(2)
    // Row A (the first column) sits above row B, and a later time sits further right.
    expect(ticks[0]!.y1).toBeLessThan(ticks[2]!.y1)
    expect(ticks[1]!.x1).toBeGreaterThan(ticks[0]!.x1)
  })

  it('fits the time axis to the events, the window and the stimulus lines, unless a range is typed', () => {
    const chart = raster({ groups: [{ name: 'A', values: [2, 3] }], referenceLines: [{ value: -1, style: 'dashed', label: 'On' }] }, { windowFrom: 4, windowTo: 6 })
    const axis = timeAxis(chart)
    expect(axis.min).toBeLessThanOrEqual(-1)
    expect(axis.max).toBeGreaterThanOrEqual(6)
    const typed = raster({ groups: [{ name: 'A', values: [0.5, 5] }] }, { xMin: 0, xMax: 1 })
    expect(timeAxis(typed)).toMatchObject({ min: 0, max: 1 })
    // The event at 5 is outside the typed range, so it is left out rather than piled on the edge.
    expect(ticksOf(typed)).toHaveLength(1)
  })

  it('names every few rows when the rows are too thin for every name', () => {
    expect(rowLabelPlan(10, 20, 10)).toEqual({ size: 10, step: 1 })
    const thin = rowLabelPlan(200, 1, 10)
    expect(thin.step).toBeGreaterThan(1)
    expect(thin.size * 1.1).toBeLessThanOrEqual(thin.step * 1 + 1e-9)
  })

  it('copes with many thousands of events', () => {
    const many = Array.from({ length: 60 }, (_, row) => ({ name: `N${row + 1}`, values: Array.from({ length: 500 }, (_, i) => (i * 7 + row) % 1000 / 100) }))
    const chart = raster({ groups: many })
    expect(ticksOf(chart)).toHaveLength(30_000)
    expect(timeAxis(chart).max).toBeGreaterThanOrEqual(9.99)
  })
})
