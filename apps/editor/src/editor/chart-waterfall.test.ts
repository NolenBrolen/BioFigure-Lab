import { describe, expect, it } from 'vitest'

import { createChart, drawChart, type ChartData } from './chart-model'
import { bandEdges, bandNames, bandOf, barSlots } from './chart-waterfall'

/** A waterfall: one value per patient, as % change in tumor size. */
const patients = (changes: (number | null)[]): ChartData => ({
  ...createChart('bar', 'none'),
  groups: changes.map((change, i) => ({ name: `P${i + 1}`, values: [change] })),
})

describe('waterfall bar charts', () => {
  it('sorts the bars high to low or low to high, keeping ties in order and empty groups last', () => {
    const chart = patients([10, null, 40, -30, 10])
    expect(barSlots(chart)).toEqual([0, 1, 2, 3, 4])
    // High to low: 40 (P3), 10 (P1), 10 (P5), -30 (P4), then the empty P2.
    expect(barSlots({ ...chart, sortBars: 'high' })).toEqual([1, 4, 0, 3, 2])
    expect(barSlots({ ...chart, sortBars: 'low' })).toEqual([1, 4, 3, 0, 2])
    // Graphs that aren't bar charts are never sorted.
    expect(barSlots({ ...chart, kind: 'line', sortBars: 'high' })).toEqual([0, 1, 2, 3, 4])
  })

  it('draws sorted bars in their new places but leaves the data and the test as entered', () => {
    const chart = { ...patients([10, 40, -30]), sortBars: 'high' as const }
    const d = drawChart(chart)
    const names = d.texts.filter((t) => t.role.kind === 'group').sort((a, b) => a.x - b.x).map((t) => t.text)
    expect(names).toEqual(['P2', 'P1', 'P3'])
    expect(chart.groups.map((g) => g.name)).toEqual(['P1', 'P2', 'P3'])
    // The tallest bar comes first, on the left.
    const tallest = d.rects.reduce((a, b) => (b.height > a.height ? b : a))
    expect(tallest.x).toBe(Math.min(...d.rects.map((r) => r.x)))
  })

  it('sorts stacked bars by their top', () => {
    const chart: ChartData = {
      ...createChart('bar-stacked', 'none'),
      groups: [
        { name: 'A', values: [1], sets: [[1]] },
        { name: 'B', values: [3], sets: [[2]] },
        { name: 'C', values: [2], sets: [[2]] },
      ],
      sortBars: 'high',
    }
    expect(barSlots(chart)).toEqual([2, 0, 1])
  })

  it('puts a value right on a line in the band beyond it: +20% is growth, −30% is shrinkage', () => {
    const edges = bandEdges({ referenceLines: [{ value: -30, style: 'dashed', label: '' }, { value: 20, style: 'dashed', label: '' }] })
    expect(edges).toEqual([20, -30])
    expect([45, 20, 19.9, 0, -29.9, -30, -80].map((v) => bandOf(edges, v))).toEqual([0, 0, 1, 1, 1, 2, 2])
    expect(bandNames(edges)).toEqual(['≥ 20', '−30 to 20', '≤ −30'])
  })

  it('colors each bar by its band once switched on, and lists the bands in the legend', () => {
    const chart: ChartData = {
      ...patients([50, 0, -60]),
      colors: ['#ff0000', '#999999', '#0000ff'],
      referenceLines: [{ value: 20, style: 'dashed', label: '' }, { value: -30, style: 'dashed', label: '' }],
      legend: true,
    }
    const fills = (c: ChartData) => drawChart(c).rects.filter((r) => r.width > 10).map((r) => r.fill)
    expect(fills({ ...chart, groups: chart.groups.slice(0, 2) })).toEqual(['#ff0000', '#999999'])
    const on = { ...chart, lineColors: true, colors: ['#ff0000', '#999999', '#0000ff', '#00ff00'], groups: [...chart.groups, { name: 'P4', values: [25] }] }
    expect(fills(on)).toEqual(['#ff0000', '#999999', '#0000ff', '#ff0000'])
    expect(drawChart(on).texts.filter((t) => t.role.kind === 'legend').map((t) => t.text)).toEqual(['≥ 20', '−30 to 20', '≤ −30'])
  })
})
