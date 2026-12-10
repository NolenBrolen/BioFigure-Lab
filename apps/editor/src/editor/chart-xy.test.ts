import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { hiddenOnXyLog, tableColors, xyAxes, xyFitNotes, xySeries, type XySettings } from './chart-xy'

const xy = (patch: Partial<ChartData> = {}, settings: Partial<XySettings> = {}): ChartData => {
  const chart = createChart('xy', 'none', { width: 360, height: 260 }, '')
  return { ...chart, ...patch, xy: { ...chart.xy!, ...settings } }
}
const groups = (x: (number | null)[], ...ys: (number | null)[][]) => [{ name: 'X', values: x }, ...ys.map((values, i) => ({ name: `Y${i + 1}`, values }))]

describe('XY charts', () => {
  it('places each dot at its real x: the first column is x, every other column a series', () => {
    const chart = xy({ groups: groups([0, 1, 10], [5, 5, 5]), legend: false })
    const d = drawChart(chart)
    expect(d.dots).toHaveLength(3)
    const [a, b, c] = d.dots.map((dot) => dot.x)
    // 1 is a tenth of the way from 0 to 10, not a third as on a group chart.
    expect((b! - a!) / (c! - a!)).toBeCloseTo(0.1, 5)
    expect(xySeries(chart).map((s) => s.name)).toEqual(['Y1'])
    expect(tableColors(chart)[0]).not.toBe(tableColors(chart)[1])
  })

  it('leaves out points a log axis cannot show, and says how many', () => {
    const chart = xy({ groups: groups([0, 1, 10, 100], [2, 3, -1, 4]), yScale: 'log' }, { xScale: 'log' })
    expect(xySeries(chart)[0]!.points.map((p) => p.x)).toEqual([1, 100])
    expect(hiddenOnXyLog(chart)).toBe(2)
    expect(xyAxes(chart).x).toMatchObject({ min: 1, max: 100, log: true })
    expect(chartSvg(chart).join('')).not.toContain('NaN')
  })

  it('draws the grid both ways, while group charts keep only lines across', () => {
    const standing = (lines: { x1: number; x2: number }[]) => lines.filter((l) => l.x1 === l.x2).length
    expect(standing(drawChart(xy({ grid: 'lines' })).gridLines)).toBeGreaterThan(0)
    expect(standing(drawChart({ ...createChart('bar', 'sd'), grid: 'lines' }).gridLines)).toBe(0)
  })

  it('draws a dashed y = x line where both axes reach', () => {
    const chart = xy({ groups: groups([0, 5, 10], [0, 5, 10]), yMin: 0, yMax: 10 }, { identityLine: true, xMin: 0, xMax: 10 })
    const line = drawChart(chart).polylines.find((p) => p.dash)
    expect(line?.points).toHaveLength(2)
    const dots = drawChart(chart).dots.slice(0, 3)
    // The line runs through points where y equals x.
    expect(line!.points[0]).toMatchObject({ x: dots[0]!.x, y: dots[0]!.y })
    expect(line!.points[1]!.x).toBeCloseTo(dots[2]!.x, 5)
    expect(line!.points[1]!.y).toBeCloseTo(dots[2]!.y, 5)
  })

  it('colors dots by a third column, which is then not drawn as a series, with a color bar', () => {
    const chart = xy({ groups: groups([1, 2, 3], [4, 5, 6], [0, 50, 100]), legend: false }, { colorBy: 2 })
    const d = drawChart(chart)
    expect(d.dots).toHaveLength(3)
    expect(new Set(d.dots.map((dot) => dot.fill)).size).toBe(3)
    // The bar's title is the column's name, and renames it on a double-click.
    expect(d.texts.find((t) => t.rotate && t.text === 'Y2')?.role).toEqual({ kind: 'group', index: 2 })
  })

  it('exports open and shaped dots as they are drawn', () => {
    const chart = xy({ groups: groups([1, 2], [3, 4]), legend: false }, { markers: [{ shape: 'square', filled: false }] })
    const d = drawChart(chart)
    expect(d.dots.every((dot) => dot.shape === 'square' && dot.fill === '#ffffff' && dot.stroke)).toBe(true)
    const svg = chartSvg(chart).join('')
    expect(svg.match(/<polygon points="[^"]+" fill="#ffffff" stroke="#[0-9A-Fa-f]{6}"/g)).toHaveLength(2)
    expect(svg).not.toContain('<circle')
  })

  it("draws each series' fitted line and its confidence band under the dots, and its note under the chart (BIO-228)", () => {
    const data = groups([1, 2, 3, 4, 5], [2.1, 3.9, 6.2, 7.8, 10.1], [5, 4.6, 4.1, 3.4, 3.1])
    const plain = drawChart(xy({ groups: data, legend: false }))
    const chart = xy({ groups: data, legend: false }, { fit: 'linear', fitBand: true })
    const d = drawChart(chart)
    expect(d.polylines.length).toBe(plain.polylines.length + 2)
    expect(d.bands).toHaveLength(2)
    expect(d.texts.filter((t) => t.role.kind === 'caption').map((t) => t.text)).toEqual([expect.stringMatching(/^Y1: y = 1\.99x \+ 0\.05, R² = 0\.99/), expect.stringMatching(/^Y2: y = −0\.5x \+ 5\.54, R² = 0\.987, p = 0\.0006/)])
    // In export the bands come before the lines and dots, so they stay underneath.
    const svg = chartSvg(chart).join('')
    expect(svg.indexOf('stroke="none"')).toBeLessThan(svg.indexOf('<polyline'))
  })

  it('says what is wrong when a series cannot be fitted, not just "not enough points" (BIO-276)', () => {
    const notes = (data: ChartData['groups']) => xyFitNotes(xy({ groups: data, legend: false }, { fit: 'linear' }))
    expect(notes(groups([2, 2, 2, 2, 2, 2, 2], [1, 2, 3, 4, 5, 6, 7]))).toEqual(['Y1: all x values are equal'])
    expect(notes(groups([1, 2], [1, null]))).toEqual([expect.stringMatching(/^Y1: not enough points/)])
    // A flat line is fitted, but without an R² and p.
    expect(notes(groups([1, 2, 3, 4], [5, 5, 5, 5]))[0]).toContain('y does not vary')
  })

  it('draws a figure saved before fits exactly as before', () => {
    const old = createChart('xy', 'none', { width: 360, height: 260 }, '')
    // As saved before the fit settings existed: the xy settings without them.
    const before: Partial<XySettings> = { ...old.xy! }
    delete before.fit
    delete before.fitBand
    delete before.fitNote
    delete before.fitGuide
    delete before.replicates
    const saved = { ...old, xy: before as XySettings }
    expect(drawChart(saved)).toEqual(drawChart(old))
    expect(drawChart(saved).bands).toBeUndefined()
  })

  it('fits a dose-response curve on a log x axis, with the IC50 in the note and a dashed EC50 guide (BIO-227)', () => {
    const doses = [0, 0.01, 0.1, 1, 10, 100]
    const viability = [100, 98, 90, 52, 12, 4]
    const chart = xy({ groups: groups(doses, viability), legend: false }, { fit: 'logistic4', fitGuide: true, xScale: 'linear' })
    const d = drawChart(chart)
    // On a linear x axis the dose 0 is drawn but left out of the fit, and the note says so.
    expect(d.texts.filter((t) => t.role.kind === 'caption').map((t) => t.text).join(' ')).toMatch(/^Y1: IC50 = 1\.\d+, Hill slope = −\d.*\(1 at dose ≤ 0 left out\)$/)
    const guide = d.polylines.find((p) => p.dash)
    expect(guide?.points).toHaveLength(3)
    // On a log x axis the curve falls from the top plateau to the bottom one, left to right.
    const curve = drawChart({ ...chart, xy: { ...chart.xy!, xScale: 'log' } }).polylines.find((p) => !p.dash)!
    expect(curve.points[0]!.y).toBeLessThan(curve.points.at(-1)!.y)
    expect(curve.points.length).toBeGreaterThan(50)
  })

  it('reads replicate columns as one series: the mean of each row with its error, as whiskers or a band (BIO-229)', () => {
    const data = [{ name: 'Time', values: [0, 1, 2] }, { name: 'Cell', values: [1, 2, 3] }, { name: 'b', values: [3, 4, 5] }, { name: 'c', values: [2, 3, null] }]
    const chart = xy({ groups: data, kind: 'xy-line', errorBars: 'sd', legend: false }, { replicates: 3 })
    const [series] = xySeries(chart)
    expect(xySeries(chart)).toHaveLength(1)
    expect(series!.name).toBe('Cell')
    expect(series!.means?.map((m) => m.y)).toEqual([2, 3, 4])
    // Row 1: 2, 4 and 3, SD 1; row 3 has two values, 3 and 5, SD √2.
    expect(series!.means?.[1]).toMatchObject({ low: 2, high: 4 })
    expect(series!.means?.[2]?.high).toBeCloseTo(4 + Math.SQRT2, 10)
    // The fit still uses every value.
    expect(series!.points).toHaveLength(8)
    // Every replicate column wears the series' color in the data table.
    const colors = tableColors(chart)
    expect(new Set(colors.slice(1)).size).toBe(1)
    expect(xyAxes(chart).y.max).toBeGreaterThanOrEqual(4 + Math.SQRT2)
    const bars = drawChart(chart)
    expect(bars.dots).toHaveLength(3)
    expect(bars.lines.filter((l) => l.color === series!.color)).toHaveLength(9)
    const band = drawChart({ ...chart, errorStyle: 'band' })
    expect(band.bands).toHaveLength(1)
    expect(band.lines.filter((l) => l.color === series!.color)).toHaveLength(0)
  })
})
