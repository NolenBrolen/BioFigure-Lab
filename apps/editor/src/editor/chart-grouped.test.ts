import { describe, expect, it } from 'vitest'

import { addSubgroup, cellValues, columnsAsGrouped, groupedCells, intoGrouped, removeSubgroup, setCellValue, stackParts, subgroupCount, subgroupNames } from './chart-grouped'
import { addRow, createChart, drawChart, moveGroup, removeGroup, removeRow, yAxis, type ChartData } from './chart-model'

const grouped = (): ChartData => createChart('bar-grouped', 'sd')

describe('grouped bars: the data layout', () => {
  it('reads a plain bar chart (an old figure) as one sub-group, and switching back leaves it as it was', () => {
    const bar = createChart('bar', 'sd')
    const asGrouped = { ...bar, kind: 'bar-grouped' as const }
    expect(subgroupCount(asGrouped)).toBe(1)
    expect(groupedCells(asGrouped).map((row) => row[0])).toEqual(bar.groups.map((g) => g.values))
    // Nothing the grouped chart needs is written into the plain one.
    expect(JSON.parse(JSON.stringify({ ...asGrouped, kind: 'bar' }))).toEqual(JSON.parse(JSON.stringify(bar)))
  })

  it('keeps every sub-group through typing, adding and removing rows, and a JSON round trip', () => {
    let chart = setCellValue(grouped(), 1, 2, 5, 9.5)
    expect(cellValues(chart.groups[2]!, 1)[5]).toBe(9.5)
    chart = addRow(chart)
    expect(chart.groups.every((g) => g.values.length === 7 && g.sets!.every((set) => set.length === 7))).toBe(true)
    chart = removeRow(chart, 0)
    expect(cellValues(chart.groups[2]!, 1)[4]).toBe(9.5)
    expect(JSON.parse(JSON.stringify(chart))).toEqual(chart)
  })

  it('adds and removes sub-groups, their colors going with them', () => {
    const start = { ...grouped(), colors: ['#111111', '#222222', '#333333'] }
    const three = setCellValue(addSubgroup(start), 2, 0, 0, 7)
    expect(subgroupNames(three)).toEqual(['WT', 'KO', 'Set 3'])
    // Taking out the first: the second becomes the groups' own values, and keeps its color.
    const withoutFirst = removeSubgroup(three, 0)
    expect(subgroupNames(withoutFirst)).toEqual(['KO', 'Set 3'])
    expect(withoutFirst.groups[0]!.values).toEqual(cellValues(three.groups[0]!, 1))
    expect(cellValues(withoutFirst.groups[0]!, 1)[0]).toBe(7)
    expect(withoutFirst.colors.slice(0, 3)).toEqual(['#222222', '#333333', '#111111'])
    // The last sub-group stays.
    expect(removeSubgroup(removeSubgroup(withoutFirst, 0), 0).subgroups).toEqual(['Set 3'])
  })

  it('moves and removes groups without changing the sub-groups’ colors', () => {
    const chart = grouped()
    const moved = moveGroup(chart, 0, 2)
    expect(moved.colors).toEqual(chart.colors)
    expect(moved.groups[2]!.sets).toEqual(chart.groups[0]!.sets)
    expect(removeGroup(chart, 0).colors).toEqual(chart.colors)
  })

  it('reads imported columns named by group and sub-group', () => {
    const columns = [
      { name: 'Control_WT', values: [1, 2] },
      { name: 'Control_KO', values: [3, null] },
      { name: 'Drug A_WT', values: [4, 5] },
      { name: 'Drug A_KO', values: [6, 7] },
      { name: 'Drug A_KO', values: [8, null] },
    ]
    const read = columnsAsGrouped(columns)
    expect(read?.subgroups).toEqual(['WT', 'KO'])
    expect(read?.groups.map((g) => [g.name, g.values, g.sets])).toEqual([
      ['Control', [1, 2], [[3]]],
      ['Drug A', [4, 5], [[6, 7, 8]]],
    ])
    // Names that don't read that way stay groups; other charts never split them.
    expect(columnsAsGrouped([{ name: 'Control', values: [1] }, { name: 'Drug', values: [2] }])).toBeUndefined()
    expect(intoGrouped({ kind: 'bar' }, columns).groups).toBe(columns)
  })
})

describe('grouped bars: drawing and statistics', () => {
  it('draws a bar per sub-group with a legend entry each, and brackets between sub-groups of one group', () => {
    const chart = { ...grouped(), test: 'twoway' as const, showNs: true, width: 480, height: 320 }
    const d = drawChart(chart)
    const legendTexts = d.texts.filter((t) => t.role.kind === 'legend').map((t) => t.text)
    expect(legendTexts).toEqual(['WT', 'KO'])
    // 6 bars (3 groups × 2 sub-groups) plus the 2 legend squares.
    expect(d.rects).toHaveLength(8)
    // Show ns: one bracket per group, each spanning less than a group's slot.
    const stars = d.texts.filter((t) => t.role.kind === 'stats')
    expect(stars).toHaveLength(3)
    const note = d.texts.filter((t) => t.role.kind === 'caption').map((t) => t.text).join(' ')
    expect(note).toContain('Two-way ANOVA')
    expect(note).toContain('interaction')
  })

  it('runs no other test on grouped bars, and no two-way ANOVA on other charts', () => {
    const anova = drawChart({ ...grouped(), test: 'anova', showNs: true })
    expect(anova.texts.some((t) => t.role.kind === 'stats')).toBe(false)
    const bar = drawChart({ ...createChart('bar', 'sd'), test: 'twoway' })
    expect(bar.texts.some((t) => t.role.kind === 'caption')).toBe(false)
  })
})

describe('stacked bars', () => {
  const stacked = (): ChartData => ({ ...createChart('bar-stacked', 'sd'), groups: [{ name: 'A', values: [10, 30], sets: [[5, 5], [-4, -4]] }], subgroups: ['x', 'y', 'z'] })

  it('stacks the parts’ means from zero, those below zero downward, each error bar reaching out from its part', () => {
    const [x, y, z] = stackParts(stacked(), stacked().groups[0]!)
    expect(x).toEqual({ from: 0, to: 20, reach: 20 + Math.sqrt(200) })
    expect(y).toEqual({ from: 20, to: 25, reach: 25 })
    expect(z).toEqual({ from: 0, to: -4, reach: -4 })
    expect(yAxis(stacked()).min).toBeLessThan(0)
  })

  it('shows each bar as shares of 100% with Show as %, without error bars, on a 0 to 100 axis', () => {
    const chart = { ...stacked(), grouped: { percent: true } }
    const [x, y, z] = stackParts(chart, chart.groups[0]!)
    expect(x!.to).toBeCloseTo(80)
    expect(y).toMatchObject({ from: x!.to, reach: 100 })
    expect(y!.to).toBeCloseTo(100)
    // A part below zero has no share.
    expect(z).toEqual({ from: 100, to: 100, reach: 100 })
    expect(yAxis(chart)).toMatchObject({ min: 0, max: 100 })
  })

  it('draws a block per part, a legend that reads top down, and never a test', () => {
    const chart = { ...createChart('bar-stacked', 'sd'), test: 'twoway' as const, showNs: true }
    const d = drawChart(chart)
    expect(d.texts.filter((t) => t.role.kind === 'legend').map((t) => t.text)).toEqual(['G2/M', 'S', 'G1'])
    // 3 groups × 3 parts, plus the 3 legend squares.
    expect(d.rects).toHaveLength(12)
    expect(d.texts.some((t) => t.role.kind === 'stats' || t.role.kind === 'caption')).toBe(false)
  })
})
