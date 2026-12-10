import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, removeRow, restoreRow, type ChartData } from './chart-model'
import { importedFlowNames, pasteFlows, sankeyFlows, sankeyLayout, type Flow } from './chart-sankey'

const flows = (rows: [string, string, number | null][]): Pick<ChartData, 'groups' | 'rowNames' | 'toNames'> => ({
  groups: [{ name: 'Amount', values: rows.map(([, , n]) => n) }],
  rowNames: rows.map(([from]) => from),
  toNames: rows.map(([, to]) => to),
})
const sankeyChart = (rows: [string, string, number | null][]): ChartData => ({ ...createChart('sankey', 'none', { width: 400, height: 260 }, ''), ...flows(rows) })
const box = { x: 0, y: 0, width: 300, height: 200 }
const layoutOpts = { nodeWidth: 10, nodeGap: 10, align: 'justify' as const }

describe('Sankey diagrams', () => {
  it('reads flows from the rows, skipping rows with a missing name, no amount above 0, or the same name at both ends', () => {
    const read = sankeyFlows(flows([['A', 'B', 5], ['', 'B', 3], ['A', '', 3], ['A', 'C', 0], ['A', 'C', null], ['B', 'B', 2], [' B ', 'C', 4]]))
    expect(read.map((f: Flow) => [f.from, f.to, f.amount, f.row])).toEqual([['A', 'B', 5, 0], ['B', 'C', 4, 6]])
  })

  it('lays out the stages left to right, with node heights and band widths following the amounts', () => {
    const laid = sankeyLayout(sankeyFlows(flows([['Stage I', 'Surgery', 60], ['Stage II', 'Surgery', 40], ['Stage II', 'Chemo', 30], ['Surgery', 'Remission', 80], ['Surgery', 'Relapse', 20], ['Chemo', 'Remission', 30]])), box, layoutOpts)
    const node = (name: string) => laid.nodes.find((n) => n.name === name)!
    expect(node('Stage I').column).toBe(0)
    expect(node('Surgery').column).toBe(1)
    expect(node('Remission').column).toBe(2)
    expect(node('Surgery').columns).toBe(3)
    // Surgery carries 100 and Chemo 30, so its bar is 10/3 as tall.
    const height = (name: string) => node(name).y1 - node(name).y0
    expect(height('Surgery') / height('Chemo')).toBeCloseTo(100 / 30, 3)
    // What flows out of a node fills it exactly: its bands' widths add up to its height.
    const out = laid.bands.filter((b) => b.from === 'Surgery').reduce((sum, b) => sum + b.width, 0)
    expect(out).toBeCloseTo(height('Surgery'), 3)
    // Everything stays inside the box.
    for (const n of laid.nodes) expect(n.y0 >= -1e-6 && n.y1 <= box.height + 1e-6 && n.x0 >= 0 && n.x1 <= box.width + 1e-6).toBe(true)
  })

  it('says so instead of drawing when the flows go round in a circle', () => {
    expect(sankeyLayout(sankeyFlows(flows([['A', 'B', 5], ['B', 'A', 2]])), box, layoutOpts).circular).toBe(true)
    const chart = sankeyChart([['A', 'B', 5], ['B', 'A', 2]])
    const d = drawChart(chart)
    expect(d.polygons).toHaveLength(0)
    expect(d.texts.some((t) => t.role.kind === 'stats')).toBe(true)
    expect(chartSvg(chart).join('')).not.toContain('NaN')
  })

  it('starts as a three-stage diagram drawn from bands and node bars', () => {
    const chart = createChart('sankey', 'none')
    const d = drawChart(chart)
    expect(d.polygons).toHaveLength(12)
    expect(d.rects).toHaveLength(8)
    expect(chartSvg(chart).join('')).not.toContain('NaN')
  })

  it('pastes a from / to / amount block with a header over the whole table, and a column of names into its own column', () => {
    const chart = sankeyChart([['A', 'B', 1]])
    const pasted = pasteFlows(chart, 'Source\tTarget\tPatients\nX\tY\t3\nY\tZ\t2', { group: -1, row: 0 })
    expect(pasted.rowNames).toEqual(['X', 'Y'])
    expect(pasted.toNames).toEqual(['Y', 'Z'])
    expect(pasted.groups[0]).toEqual({ name: 'Patients', values: [3, 2] })
    const targets = pasteFlows(pasted, 'Q\nR', { group: -2, row: 0 })
    expect(targets.rowNames).toEqual(['X', 'Y'])
    expect(targets.toNames).toEqual(['Q', 'R'])
    expect(targets.groups[0]?.values).toEqual([3, 2])
  })

  it('keeps each row’s from and to names with its amount when a row is taken out and put back', () => {
    const chart = sankeyChart([['A', 'B', 1], ['C', 'D', 2]])
    const removed = removeRow(chart, 0)
    expect(sankeyFlows(removed).map((f) => [f.from, f.to, f.amount])).toEqual([['C', 'D', 2]])
    expect(sankeyFlows(restoreRow(removed, chart, 0)).map((f) => [f.from, f.to, f.amount])).toEqual([['A', 'B', 1], ['C', 'D', 2]])
  })

  it('takes the from and to names from the first two text columns left out of an import', () => {
    const rows = [['From', 'To', 'n'], ['A', 'B', '5'], ['B', 'C', '4']]
    expect(importedFlowNames(rows, { header: true, orientation: 'columns', leftOut: [0, 1] })).toEqual({ rowNames: ['A', 'B'], toNames: ['B', 'C'] })
    expect(importedFlowNames(rows, { header: true, orientation: 'columns', leftOut: [0] })).toBeUndefined()
  })

  it('keeps long names inside the chart, cut short with "…" at 30% of the width at the sides and fitted into the gap in the middle', () => {
    const long = 'This is a really long node name that goes on and on and on forever'
    const chart = sankeyChart([[long, 'Completed treatment protocol with extra words', 5], ['Completed treatment protocol with extra words', 'Another extremely long destination name here for testing', 5]])
    const d = drawChart(chart)
    const names = d.texts.filter((t) => t.role.kind === 'tick')
    expect(names).toHaveLength(3)
    for (const t of names) {
      const w = t.text.length * t.size * 0.55
      const [from, to] = t.anchor === 'end' ? [t.x - w, t.x] : [t.x, t.x + w]
      expect(from).toBeGreaterThanOrEqual(-0.5)
      expect(to).toBeLessThanOrEqual(400.5)
    }
    // Side names take at most 30% of the width; the full names stay in the data.
    const first = names.find((t) => t.anchor === 'end')!
    expect(first.text.endsWith('…')).toBe(true)
    expect(first.text.length * first.size * 0.55).toBeLessThanOrEqual(400 * 0.3 + 0.5)
    expect(chart.rowNames?.[0]).toBe(long)
    // A middle name stops before the next column's bars.
    const middle = names.find((t) => t.text.startsWith('Completed'))!
    const nextBar = Math.max(...d.rects.map((r) => r.x))
    expect(middle.x + middle.text.length * middle.size * 0.55).toBeLessThanOrEqual(nextBar + 0.5)
  })
})
