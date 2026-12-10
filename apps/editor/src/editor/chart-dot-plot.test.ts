import { describe, expect, it } from 'vitest'

import { dotPlotColumns, dotPlotScene, type DotPlotSettings } from './chart-dot-plot'
import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { seriesBlocks, sizeLegendValues, sizeRadius, xyColumns, xyScene, type XySettings } from './chart-xy'

const dotPlot = (groups: { name: string; values: (number | null)[] }[], rowNames: string[], settings: Partial<DotPlotSettings> = {}, size = { width: 360, height: 300 }): ChartData => {
  const chart = createChart('dot-plot', 'none', size, '')
  return { ...chart, groups, rowNames, dotPlot: { ...chart.dotPlot!, ...settings } }
}

const xy = (settings: Partial<XySettings>): ChartData => {
  const chart = createChart('xy', 'none', { width: 360, height: 260 }, '')
  return {
    ...chart,
    legend: false,
    groups: [
      { name: 'X', values: [1, 2, 3] },
      { name: 'Y', values: [1, 2, 3] },
      { name: 'Cells', values: [100, 25, null] },
    ],
    xy: { ...chart.xy!, ...settings },
  }
}

describe('Dot sizes', () => {
  it('grows a dot’s area, not its radius, with its value, and gives no dot to nothing', () => {
    expect(sizeRadius(100, 100, 10)).toBeCloseTo(10, 9)
    // A quarter of the value is a quarter of the area: half the radius.
    expect(sizeRadius(25, 100, 10)).toBeCloseTo(5, 9)
    expect(sizeRadius(400, 100, 10)).toBeCloseTo(10, 9)
    expect([sizeRadius(0, 100, 10), sizeRadius(-3, 100, 10), sizeRadius(null, 100, 10), sizeRadius(5, 0, 10)]).toEqual([0, 0, 0, 0])
  })

  it('shows up to four tidy steps up to the largest value in the size legend', () => {
    expect(sizeLegendValues(87)).toEqual([25, 50, 75])
    for (const top of [0.37, 3, 99, 12_000]) {
      const steps = sizeLegendValues(top)
      expect(steps.length).toBeGreaterThan(0)
      expect(steps.length).toBeLessThanOrEqual(4)
      expect(Math.max(...steps)).toBeLessThanOrEqual(top)
      expect(Math.min(...steps)).toBeGreaterThan(0)
    }
    expect(sizeLegendValues(0)).toEqual([])
  })

  it('sizes an XY chart’s dots by a column, which is then no series, with its name over the size legend', () => {
    const chart = xy({ sizeBy: 2, sizeMax: 12 })
    expect(seriesBlocks(chart)).toEqual([[1]])
    expect(xyColumns(chart)).toMatchObject({ sizeBy: 2 })
    expect(xyScene(chart).sizeBy).toMatchObject({ top: 100, column: 2, title: 'Cells', maxRadius: 12 })
    const d = drawChart(chart)
    const plotted = d.dots.filter((dot) => dot.y >= d.plot.top && dot.y <= d.plot.top + d.plot.height && dot.x <= d.plot.left + d.plot.width)
    // The row with no size has no dot; the biggest is drawn first so the small one stays on top.
    expect(plotted.map((dot) => dot.r)).toEqual([12, 6])
    expect(d.texts.find((t) => t.text === 'Cells')?.role).toEqual({ kind: 'group', index: 2 })
    // Turned off, every dot is the same size again and the column is a series.
    expect(seriesBlocks(xy({ sizeBy: null }))).toEqual([[1], [2]])
  })
})

describe('Dot plots', () => {
  const cells = [
    { name: 'T cells', values: [90, 5, null] },
    { name: 'T cells (mean)', values: [2.5, 0.1, 1] },
    { name: 'B cells', values: [3, 80, 40] },
    { name: 'B cells (mean)', values: [0.1, 3, 1.2] },
  ]

  it('reads the columns in pairs, sizes then colors, named by the first of each pair', () => {
    const chart = dotPlot(cells, ['CD3E', 'MS4A1', 'LYZ'])
    expect(dotPlotColumns(chart)).toEqual([
      { name: 'T cells', size: 0, color: 1 },
      { name: 'B cells', size: 2, color: 3 },
    ])
    const scene = dotPlotScene(chart)
    expect(scene.x.named?.names).toEqual(['T cells', 'B cells'])
    // The first row at the top: the y axis reads from the bottom up.
    expect(scene.y.named?.names).toEqual(['LYZ', 'MS4A1', 'CD3E'])
    const t = scene.series[0]!.points
    expect(t.map((p) => [p.x, p.y, p.size, p.value])).toEqual([
      [1, 3, 90, 2.5],
      [1, 2, 5, 0.1],
    ])
    expect(scene.sizeBy?.top).toBe(90)
    expect(scene.colorBy).toMatchObject({ column: -1, title: 'Mean expression' })
  })

  it('reads every column as sizes when not paired, and draws the dots in one color', () => {
    const chart = dotPlot(cells, ['CD3E', 'MS4A1', 'LYZ'], { paired: false, color: '#123456' })
    expect(dotPlotColumns(chart).map((c) => c.name)).toEqual(['T cells', 'T cells (mean)', 'B cells', 'B cells (mean)'])
    expect(dotPlotScene(chart).colorBy).toBeUndefined()
    expect(drawChart(chart).dots.filter((d) => d.fill === '#123456').length).toBe(11)
  })

  it('fits the largest dot to its cell and tilts column names too wide for their slot', () => {
    const wide = dotPlot([{ name: 'Classical monocytes, CD14 high', values: [100, 50] }, { name: 'x', values: [1, 2] }, { name: 'Plasmacytoid dendritic cells', values: [80, 10] }, { name: 'y', values: [1, 2] }], ['A', 'B'], {}, { width: 220, height: 260 })
    const d = drawChart(wide)
    const biggest = Math.max(...d.dots.filter((dot) => dot.x < d.plot.left + d.plot.width).map((dot) => dot.r))
    expect(biggest).toBeLessThanOrEqual(Math.min(d.plot.width / 2, d.plot.height / 2) * 0.45 + 1e-9)
    expect(d.texts.filter((t) => t.angle === -45).map((t) => t.text)).toEqual(['Classical monocytes, CD14 high', 'Plasmacytoid dendritic cells'])
    expect(chartSvg(wide).join('')).not.toContain('NaN')
  })
})
