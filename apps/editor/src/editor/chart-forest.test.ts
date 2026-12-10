import { describe, expect, it } from 'vitest'

import { forestAxis, forestLabel, forestRows, hiddenOnForestLog, type ForestSettings } from './chart-forest'
import { pasteHeatmap } from './chart-heatmap'
import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'

const forest = (patch: Partial<ChartData> = {}, settings: Partial<ForestSettings> = {}): ChartData => {
  const chart = createChart('forest', 'none', { width: 420, height: 260 }, '')
  return { ...chart, ...patch, forest: { ...chart.forest!, ...settings } }
}
const table = (names: string[], ...columns: (number | null)[][]): Partial<ChartData> => ({ rowNames: names, groups: columns.map((values, i) => ({ name: `C${i}`, values })) })

describe('forest plots', () => {
  it('reads each row as a study, a heading (name without numbers) or the overall result', () => {
    const chart = forest(table(['Adults', 'Trial A', 'Trial B', '', 'Overall'], [null, 0.8, 1.2, 0.5, 0.9], [null, 1.1, 0.9, 0.4, 0.8], [null, 0.6, 1.6, 0.6, 1.0], [null, 10, 0, null, null]))
    const rows = forestRows(chart)
    expect(rows.map((r) => [r.name, r.kind])).toEqual([['Adults', 'heading'], ['Trial A', 'study'], ['Trial B', 'study'], ['', 'study'], ['Overall', 'overall']])
    // Ends typed the wrong way round are swapped; a weight of 0 counts as none.
    expect(rows[1]).toMatchObject({ lower: 0.6, upper: 1.1, weight: 10 })
    expect(rows[2]!.weight).toBeNull()
    expect(forestRows({ ...chart, forest: { ...chart.forest!, overall: false } }).at(-1)!.kind).toBe('study')
    expect(forestLabel(rows[1]!, 2)).toBe('0.80 [0.60, 1.10]')
  })

  it('puts ratios on a log axis that always reaches 1, and differences on a linear one that reaches 0', () => {
    const ratio = forestAxis(forest(table(['A', 'B'], [1.5, 3], [1.2, 2], [2, 4.5])))
    expect(ratio.log).toBe(true)
    expect(ratio.min).toBeLessThanOrEqual(1)
    expect(ratio.max).toBeGreaterThanOrEqual(4.5)
    expect(ratio.ticks).toContain(1)
    const diff = forestAxis(forest(table(['A'], [2], [1], [3]), { measure: 'difference' }))
    expect(diff).toMatchObject({ log: false, noEffect: 0 })
    expect(diff.min).toBeLessThanOrEqual(0)
    // On a ratio axis rows at or below 0 can't be drawn: they stay named, with n/a at the right, and are counted.
    const bad = forest(table(['A', 'B'], [0.5, -0.2], [0.3, -0.5], [0.9, 0.1]))
    expect(forestRows(bad).map((r) => r.kind)).toEqual(['overall', 'skipped'])
    expect(hiddenOnForestLog(bad)).toBe(1)
  })

  it('sizes squares by weight (area), draws the no-effect line and the overall diamond', () => {
    const d = drawChart(forest(table(['A', 'B', 'Overall'], [0.8, 0.9, 0.85], [0.6, 0.7, 0.75], [1.1, 1.2, 0.95], [40, 10, null])))
    const [a, b] = d.rects
    expect(a!.width / b!.width).toBeCloseTo(2, 5)
    expect(d.polygons).toHaveLength(1)
    expect(d.gridLines.filter((l) => l.dash && l.x1 === l.x2)).toHaveLength(1)
    // Rows run down from the top in table order.
    expect(a!.y).toBeLessThan(b!.y)
  })

  it('takes a whole table pasted with its names and header, and copes with odd data', () => {
    const pasted = pasteHeatmap(forest(), 'Study\tOR\tLow\tHigh\tWeight\nX\t1.4\t1.1\t1.9\t30\nY\t0.9\t0.6\t1.3\t20', { r: 0, c: -1 })
    expect(pasted.rowNames).toEqual(['X', 'Y'])
    expect(forestRows(pasted).map((r) => [r.name, r.estimate])).toEqual([['X', 1.4], ['Y', 0.9]])
    for (const patch of [table([]), table(['Only a name']), table(['A'], [1], [1], [1]), { groups: [], rowNames: undefined }]) {
      const chart = forest(patch)
      expect(() => drawChart(chart)).not.toThrow()
      expect(chartSvg(chart).join('')).not.toContain('NaN')
    }
  })

  it('draws a row the log axis cannot show as a normal name with a gray "n/a (≤ 0)" at the right, not as a heading', () => {
    const chart = forest(table(['Subgroup', 'Bad study', 'Good study'], [null, 0, 0.8], [null, -1, 0.6], [null, 0.5, 1.1]))
    expect(forestRows(chart).map((r) => [r.name, r.kind])).toEqual([['Subgroup', 'heading'], ['Bad study', 'skipped'], ['Good study', 'overall']])
    const d = drawChart(chart)
    const name = d.texts.find((t) => t.text === 'Bad study')!
    expect(name.bold).toBeFalsy()
    const note = d.texts.find((t) => t.text === 'n/a (≤ 0)')!
    expect(note.color).toBe('#808080')
    expect(note.y).toBeCloseTo(name.y, 5)
    // It is not drawn as a mark, and the heading above it stays bold.
    expect(d.texts.find((t) => t.text === 'Subgroup')!.bold).toBe(true)
    // A row with only some numbers is the same, with a plain "n/a".
    const partial = forest(table(['Half'], [0.9], [null], [null]))
    expect(forestRows(partial)[0]!.kind).toBe('skipped')
    expect(drawChart(partial).texts.some((t) => t.text === 'n/a')).toBe(true)
  })
})
