import { describe, expect, it } from 'vitest'

import { importedRowNames } from './chart-heatmap'
import { ellipseGroups, ellipsesScene, type EllipseSettings } from './chart-group-ellipses'
import { chartSvg, createChart, drawChart, groupColor, type ChartData } from './chart-model'

const chart = (x: (number | null)[], y: (number | null)[], names: string[], settings: Partial<EllipseSettings> = {}): ChartData => {
  const base = createChart('ellipses', 'none', { width: 360, height: 280 }, '')
  return { ...base, groups: [{ name: 'PC1', values: x }, { name: 'PC2', values: y }], rowNames: names, ellipses: { ...base.ellipses!, ...settings } }
}

describe('Group ellipses', () => {
  it('groups the rows by their names, in order of first appearance, leaving out rows without both numbers', () => {
    const c = chart([1, 2, 3, null, 5, 6], [1, 2, 3, 4, null, 6], ['LPS', 'Control', 'LPS', 'LPS', 'Control', ''])
    expect(ellipseGroups(c).map((g) => [g.name, g.points.map((p) => p.row)])).toEqual([
      ['LPS', [0, 2]],
      ['Control', [1]],
      ['No group', [5]],
    ])
    // Each group's dots in the chart's colors in turn, named in the legend.
    expect(ellipsesScene(c).series.map((s) => [s.name, s.color])).toEqual([0, 1, 2].map((i) => [ellipseGroups(c)[i]!.name, groupColor(c, i)]))
  })

  it('draws each group’s ellipse with a pale fill under its dots, and says which groups are too small for one', () => {
    const c = chart([0, 2, 1, 1.5, 9, 10], [0, 1, 3, 2, 9, 9], ['A', 'A', 'A', 'A', 'B', 'B'])
    const scene = ellipsesScene(c)
    expect(scene.ellipses).toHaveLength(1)
    expect(scene.notes.join(' ')).toContain('No ellipse for B')
    const d = drawChart(c)
    expect(d.bands).toHaveLength(1)
    const outline = d.polylines.find((p) => p.color === groupColor(c, 0))
    // Closed: it ends where it starts, and stays inside the plot.
    expect(outline?.points.at(-1)).toEqual(outline?.points[0])
    for (const p of outline?.points ?? []) {
      expect(p.x).toBeGreaterThanOrEqual(d.plot.left - 1e-9)
      expect(p.y).toBeLessThanOrEqual(d.plot.top + d.plot.height + 1e-9)
    }
    // The axes reach round the whole ellipse, not only the dots.
    const xs = scene.ellipses![0]!.points.map((p) => p.x)
    expect(Math.min(...xs)).toBeLessThan(0)
    expect(chartSvg(c).join('')).not.toContain('NaN')
  })

  it('draws no ellipses when turned off, and no fill when the fill is off', () => {
    const x = [0, 2, 1, 1.5]
    const y = [0, 1, 3, 2]
    const names = ['A', 'A', 'A', 'A']
    expect(ellipsesScene(chart(x, y, names, { level: null })).ellipses).toEqual([])
    const unfilled = drawChart(chart(x, y, names, { fill: false }))
    expect(unfilled.bands ?? []).toHaveLength(0)
  })

  it('takes each sample’s group from the text column with the fewest different values when importing', () => {
    const rows = [
      ['Sample', 'PC1', 'PC2', 'Condition'],
      ['S1', '1', '2', 'Control'],
      ['S2', '2', '1', 'Control'],
      ['S3', '5', '6', 'LPS'],
    ]
    const choice = { header: true, orientation: 'columns' as const, leftOut: [0, 3] }
    expect(importedRowNames(rows, choice, true)).toEqual(['Control', 'Control', 'LPS'])
    // Other charts keep the first left-out column, as before.
    expect(importedRowNames(rows, choice)).toEqual(['S1', 'S2', 'S3'])
  })
})
