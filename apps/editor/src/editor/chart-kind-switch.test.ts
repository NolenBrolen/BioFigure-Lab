import { describe, expect, it } from 'vitest'

import { applyChartChange } from './chart-kind-switch'
import { AREA_NEEDS_X } from './chart-area'
import { createChart, drawChart, type ChartData } from './chart-model'
import { pieSlices } from './chart-pie'
import { barSlots } from './chart-waterfall'

const switchTo = (chart: ChartData, kind: ChartData['kind']) => applyChartChange(chart, { kind })

describe('switching a chart to another graph type', () => {
  it('keeps a stacked area’s x column out of a pie’s slices and brings it back on the way back (BIO-272)', () => {
    const area = createChart('area-stacked', 'none')
    const layers = area.groups.length - 1
    const pie = switchTo(area, 'pie')
    expect(pie.groups.map((g) => g.name)).not.toContain('Day')
    expect(pieSlices(pie)).toHaveLength(layers)
    // Bar and donut leave it out too.
    expect(switchTo(area, 'donut').groups).toHaveLength(layers)
    expect(switchTo(area, 'bar').groups.map((g) => g.name)).not.toContain('Day')
    // Back to an area: the x column is the first column again, and the values are as they were.
    const back = switchTo(pie, 'area-stacked')
    expect(back.groups).toEqual(area.groups)
    expect(back.xAside).toBeUndefined()
  })

  it('does the same for an XY chart’s x column (BIO-272)', () => {
    const xy = createChart('xy', 'none')
    const bar = switchTo(xy, 'bar')
    expect(bar.groups.map((g) => g.name)).toEqual(xy.groups.slice(1).map((g) => g.name))
    expect(switchTo(bar, 'xy').groups).toEqual(xy.groups)
    // XY to a stacked area keeps its x column where it is.
    expect(switchTo(xy, 'area-stacked').groups).toEqual(xy.groups)
  })

  it('turns a pie’s or a bar chart’s groups into layers over a made-up x column (BIO-272)', () => {
    const bars = createChart('bar', 'sd')
    const area = switchTo(bars, 'area-stacked')
    expect(area.groups[0]).toEqual({ name: 'x', values: [1, 2, 3, 4] })
    expect(area.groups.slice(1).map((g) => g.name)).toEqual(bars.groups.map((g) => g.name))
    expect(area.groups[1]!.values).toEqual(bars.groups[0]!.values)
    expect(drawChart(area).polygons).toHaveLength(bars.groups.length)
    // One value per group (a pie) would be one row, which can't be drawn: the values stand over x = 1 and 2.
    const fromPie = switchTo(createChart('pie', 'none'), 'area-stacked')
    expect(fromPie.groups[0]!.values).toEqual([1, 2])
    expect(fromPie.groups[1]!.values).toEqual([92, 92])
    expect(drawChart(fromPie).polygons).toHaveLength(4)
  })

  it('says so in the chart when a stacked area has fewer than two x values (BIO-272)', () => {
    const one: ChartData = { ...createChart('area-stacked', 'none'), groups: [{ name: 'Day', values: [1] }, { name: 'A', values: [3] }] }
    const note = drawChart(one).texts.map((t) => t.text).join(' ')
    expect(note).toContain(AREA_NEEDS_X)
    expect(drawChart(createChart('area-stacked', 'none')).texts.map((t) => t.text).join(' ')).not.toContain('Needs')
  })

  it('names the axes after the data columns when a volcano, Manhattan or Bland–Altman plot becomes XY dots (BIO-272)', () => {
    const volcano = switchTo(createChart('volcano', 'none'), 'xy')
    expect(volcano.xTitle).toBe('log2 fold change')
    expect(volcano.yTitle).toBe('p value')
    expect(volcano.textStyles?.yTitle).toBeUndefined()
    const bland = switchTo(createChart('bland-altman', 'none'), 'xy')
    expect([bland.xTitle, bland.yTitle]).toEqual(['Meter', 'Analyzer'])
    const manhattan = switchTo(createChart('manhattan', 'none'), 'xy')
    expect([manhattan.xTitle, manhattan.yTitle]).toEqual(['Chromosome', 'Position'])
    // A title the user wrote stays.
    const mine = switchTo({ ...createChart('bland-altman', 'none'), yTitle: 'Bias' }, 'xy')
    expect(mine.xTitle).toBe('Meter')
    expect(mine.yTitle).toBe('Bias')
  })
})

describe('sorting 100% stacked bars (BIO-273)', () => {
  it('keeps the typed order when every bar totals 100 give or take rounding', () => {
    // These three split into parts whose shares add up to 100.00000000000001, 100 and 99.99999999999999.
    const chart: ChartData = {
      ...createChart('bar-stacked', 'none'),
      groups: [
        { name: 'A', values: [7], sets: [[1], [1]] },
        { name: 'B', values: [2], sets: [[3], [7]] },
        { name: 'C', values: [1], sets: [[1], [1]] },
      ],
      subgroups: ['G1', 'S', 'G2'],
      grouped: { percent: true },
    }
    expect(barSlots({ ...chart, sortBars: 'high' })).toEqual([0, 1, 2])
    expect(barSlots({ ...chart, sortBars: 'low' })).toEqual([0, 1, 2])
  })
})
