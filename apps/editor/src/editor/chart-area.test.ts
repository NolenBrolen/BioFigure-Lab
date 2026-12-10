import { describe, expect, it } from 'vitest'

import { areaAxes, areaStack, areaYLabel } from './chart-area'
import { chartSvg, createChart, drawChart, removeGroup, type ChartData } from './chart-model'
import { tableColors } from './chart-xy'

const area = (patch: Partial<ChartData> = {}, percent = false): ChartData => {
  const chart = createChart('area-stacked', 'none', { width: 360, height: 260 }, '')
  return { ...chart, ...patch, area: { percent } }
}
const groups = (x: (number | null)[], ...layers: (number | null)[][]) => [{ name: 'X', values: x }, ...layers.map((values, i) => ({ name: `L${i + 1}`, values }))]

describe('stacked area charts', () => {
  it('piles each layer on the ones before it, in order of x', () => {
    const s = areaStack(area({ groups: groups([10, 0, 5], [1, 2, 3], [4, 5, 6]) }))
    expect(s.xs).toEqual([0, 5, 10])
    // Rows are sorted by x, so the first point is the row with x = 0.
    expect(s.bottoms[0]).toEqual([0, 0, 0])
    expect(s.tops[0]).toEqual([2, 3, 1])
    expect(s.bottoms[1]).toEqual(s.tops[0])
    expect(s.tops[1]).toEqual([7, 9, 5])
  })

  it('counts empty and negative cells as 0 and skips rows without an x', () => {
    const s = areaStack(area({ groups: groups([0, 1, null, 2], [3, null, 9, -4], [1, 1, 9, 1]) }))
    expect(s.xs).toEqual([0, 1, 2])
    expect(s.tops[0]).toEqual([3, 0, 0])
    expect(s.tops[1]).toEqual([4, 1, 1])
  })

  it('at 100% scales every x to add up to 100, and the axis runs 0 to 100 with (%) in its title', () => {
    const chart = area({ groups: groups([0, 1, 2], [1, 3, 0], [3, 1, 0]), yTitle: 'Share' }, true)
    const s = areaStack(chart)
    expect(s.tops[1]).toEqual([100, 100, 0])
    expect(s.tops[0]![0]).toBeCloseTo(25, 9)
    expect(areaAxes(chart).y).toMatchObject({ min: 0, max: 100 })
    expect(areaYLabel(chart)).toBe('Share (%)')
    expect(areaYLabel({ ...chart, yUnit: 'fraction' })).toBe('Share (fraction)')
  })

  it('reaches both ends of the plot and the highest total on the y axis', () => {
    const chart = area({ groups: groups([3, 7, 12], [10, 20, 30], [5, 5, 5]) })
    const axes = areaAxes(chart)
    expect(axes.x).toMatchObject({ min: 3, max: 12 })
    expect(axes.y.min).toBe(0)
    expect(axes.y.max).toBeGreaterThanOrEqual(35)
    const d = drawChart(chart)
    expect(d.polygons).toHaveLength(2)
    const xs = d.polygons.flatMap((p) => p.points.map((pt) => pt.x))
    expect(Math.min(...xs)).toBeCloseTo(d.plot.left, 6)
    expect(Math.max(...xs)).toBeCloseTo(d.plot.left + d.plot.width, 6)
    expect(chartSvg(chart).join('')).not.toContain('NaN')
  })

  it('treats the first column as x: gray in the table, and removing a layer keeps the others’ colors', () => {
    const chart = area()
    const colors = tableColors(chart)
    expect(colors[1]).toBe(chart.colors[0])
    expect(colors[0]).not.toBe(colors[1])
    const second = chart.colors[1]
    expect(removeGroup(chart, 1).colors[0]).toBe(second)
  })
})
