import { describe, expect, it } from 'vitest'

import { renameChartText } from './chart-label-editor'
import { chartSizeForPage, chartSvg, createChart, drawChart, fitGroupLabels, heightToFit, roughMeasure, textBox, moveGroup, parseNumber, parsePasted, pasteInto, removeGroup, removeRow, groupColor, setValue, errorBounds, stats, withDefaults, yAxis, yLabel, type ChartData } from './chart-model'

describe('pasting chart data', () => {
  it('reads a block from Excel or Google Sheets, with group names from the first row', () => {
    expect(parsePasted('Control\tDrug A\n1\t2,5\n1.5\t\n')).toEqual([
      { name: 'Control', values: [1, 1.5] },
      { name: 'Drug A', values: [2.5, null] },
    ])
  })

  it('reads decimal commas and leaves unreadable cells empty', () => {
    expect(parseNumber('1,25')).toBe(1.25)
    expect(parseNumber('1,250.5')).toBe(1250.5)
    expect(parseNumber('n/a')).toBeNull()
  })

  it('reads the real minus sign, and takes the last of a point and a comma as the decimal mark', () => {
    expect(parseNumber('−2.5')).toBe(-2.5)
    expect(parseNumber('–2,5')).toBe(-2.5)
    expect(parseNumber('1.234,5')).toBe(1234.5)
    expect(parseNumber('1,234.5')).toBe(1234.5)
    expect(parseNumber('1,234')).toBe(1.234)
  })

  it('reads percentages and quoted cells, and takes the quotes off quoted group names', () => {
    expect(parsePasted('"Drug A"\tDrug B\n"1.5"\t12%\n"2,5"\t30 %')).toEqual([
      { name: 'Drug A', values: [1.5, 2.5] },
      { name: 'Drug B', values: [12, 30] },
    ])
  })

  it('pastes numbers into the cell they land on, growing the table', () => {
    const chart = { ...createChart('bar', 'sd'), groups: [{ name: 'A', values: [1, 2] }] }
    const pasted = pasteInto(chart, '7\t8\n9\t10', { r: 1, c: 0 })
    expect(pasted.groups).toEqual([
      { name: 'A', values: [1, 7, 9] },
      { name: 'Group 2', values: [null, 8, 10] },
    ])
  })
})

describe('pasting German Excel data (BIO-188)', () => {
  it('reads tab-separated cells with decimal commas and thousands points as numbers, and text stays a name', () => {
    expect(parsePasted('Kontrolle\tDosis\n3,5\t1.234,5\n4,25\t2.000')).toEqual([
      { name: 'Kontrolle', values: [3.5, 4.25] },
      { name: 'Dosis', values: [1234.5, 2] },
    ])
  })

  it('reads semicolon-separated rows with decimal commas', () => {
    expect(parsePasted('1,5;2,5\n3,5;4,5')).toEqual([
      { name: 'Group 1', values: [1.5, 3.5] },
      { name: 'Group 2', values: [2.5, 4.5] },
    ])
  })
})

describe('chart numbers', () => {
  it('works out the mean, SD and SEM', () => {
    const s = stats([2, 4, 4, 4, 5, 5, 7, 9, null])!
    expect(s.mean).toBe(5)
    expect(s.sd).toBeCloseTo(2.138, 3)
    expect(s.sem).toBeCloseTo(2.138 / Math.sqrt(8), 3)
  })

  it('starts a bar chart at zero and keeps a typed axis range', () => {
    const chart = createChart('bar', 'sd')
    expect(yAxis(chart).min).toBe(0)
    expect(yAxis({ ...chart, yMin: 0.5, yMax: 4 })).toMatchObject({ min: 0.5, max: 4 })
    expect(yLabel({ ...chart, yTitle: 'Concentration', yUnit: 'mM' })).toBe('Concentration (mM)')
  })

  it('follows typed values: a taller group gets a taller bar', () => {
    const before = drawChart(createChart('bar', 'none')).rects[0]!
    const after = drawChart(setValue(createChart('bar', 'none'), 0, 0, '9')).rects[0]!
    expect(after.height).toBeGreaterThan(before.height)
  })
})

describe('chart export', () => {
  it('writes plain vector shapes and text, not a picture', () => {
    const chart = { ...createChart('bar', 'sem'), legend: true, xTitle: 'Treatment' }
    const svg = chartSvg(chart).join('')
    expect(svg).not.toContain('<image')
    expect(svg.match(/<rect /g)).toHaveLength(chart.groups.length * 2) // bars, legend keys
    for (const text of ['Control', 'Drug A', 'Fold change', 'Treatment']) expect(svg).toContain(`>${text}</text>`)
  })

  it('draws the same after saving and loading', () => {
    const chart = { ...createChart('scatter', 'sd'), yUnit: 'µM', colors: ['#123456'] }
    const reloaded = JSON.parse(JSON.stringify(chart)) as typeof chart
    expect(chartSvg(reloaded)).toEqual(chartSvg(chart))
  })
})

describe('arranging a chart', () => {
  it('takes a row out of every group, the rows under it moving up', () => {
    const chart = createChart('bar', 'sd')
    const removed = removeRow(chart, 1)
    for (const [i, group] of removed.groups.entries()) {
      const before = chart.groups[i]?.values ?? []
      expect(group.values).toEqual([before[0], ...before.slice(2)])
    }
  })

  it('moves a group to another place, taking its color along', () => {
    const chart = createChart('bar', 'sd')
    const moved = moveGroup(chart, 0, 2)
    expect(moved.groups.map((g) => g.name)).toEqual(['Drug A', 'Drug B', 'Control'])
    expect(moved.colors.slice(0, 3)).toEqual([chart.colors[1], chart.colors[2], chart.colors[0]])
  })

  it('renames a group or a title from the text double-clicked on the chart', () => {
    const chart = createChart('bar', 'sd')
    const texts = drawChart(chart).texts
    const label = texts.find((t) => t.text === 'Drug A')
    const yTitle = texts.find((t) => t.role.kind === 'yTitle')
    expect(label && renameChartText(chart, label, 'My drug')?.groups[1]?.name).toBe('My drug')
    expect(yTitle && renameChartText(chart, yTitle, 'Signal')?.yTitle).toBe('Signal')
  })

  it('draws the name, the line underneath and significance stars; wider gaps make narrower bars', () => {
    const chart: ChartData = { ...createChart('bar', 'sd'), title: 'Figure 1', caption: 'Primers: GAPDH', test: 'anova' }
    const texts = drawChart(chart).texts
    const title = texts.find((t) => t.role.kind === 'title')
    expect(title).toMatchObject({ text: 'Figure 1', bold: true })
    expect(texts.filter((t) => t.role.kind === 'caption').map((t) => t.text).join(' ')).toMatch(/Primers: GAPDH.*One-way ANOVA/)
    expect(texts.some((t) => t.role.kind === 'stats' && t.text.startsWith('*'))).toBe(true)
    const below = drawChart({ ...chart, titlePosition: 'bottom' }).texts.find((t) => t.role.kind === 'title')
    expect(below?.y).toBeGreaterThan(title?.y ?? Infinity)
    expect(drawChart({ ...chart, barWidth: 0.3 }).rects[0]?.width).toBeLessThan(drawChart(chart).rects[0]?.width ?? 0)
  })

  it('opens charts saved before these settings existed', () => {
    const old: Partial<ChartData> = { ...createChart('bar', 'sd') }
    delete old.title
    delete old.test
    delete old.barWidth
    expect(withDefaults(old as ChartData)).toMatchObject({ title: '', test: 'none', barWidth: 0.6 })
  })

  it('draws a chart that has no data source, as charts made before Your data do', () => {
    const chart = createChart('bar', 'sd')
    expect(chart.source).toBeUndefined()
    expect(drawChart(withDefaults(chart)).rects.length).toBe(chart.groups.length)
    const withSource = { ...chart, source: { id: 'd1', name: 'plate.csv', importedAt: 1 } }
    expect(drawChart(withSource).rects.length).toBe(chart.groups.length)
  })
})

describe('chart text and error bars', () => {
  it('gives a new chart a left-aligned name', () => {
    expect(createChart('bar', 'sd', undefined, 'Chart 2')).toMatchObject({ title: 'Chart 2', titleAlign: 'left' })
  })

  it('aligns the text under the chart', () => {
    const chart: ChartData = { ...createChart('bar', 'sd'), caption: 'Primers', captionAlign: 'right' }
    expect(drawChart(chart).texts.find((t) => t.role.kind === 'caption')).toMatchObject({ x: chart.width, anchor: 'end' })
  })

  it('runs a bar chart error bar down into the bar only when asked', () => {
    const lowest = (chart: ChartData) => {
      const d = drawChart(chart)
      // Upright lines right of the y axis: the error bars.
      return Math.max(...d.lines.filter((l) => l.x1 === l.x2 && l.x1 > d.plot.left + 1).map((l) => Math.max(l.y1, l.y2)))
    }
    const chart = createChart('bar', 'sd')
    expect(lowest({ ...chart, errorInside: true })).toBeGreaterThan(lowest(chart))
  })

  it('draws the error bar of a bar below zero downward, away from zero, with the cap at its outer end', () => {
    const chart: ChartData = { ...createChart('bar', 'sd'), groups: [{ name: 'A', values: [-4, -5, -6] }] }
    const d = drawChart(chart)
    const bar = d.rects[0]!
    const stem = d.lines.find((l) => l.x1 === l.x2 && l.x1 > d.plot.left + 1 && l.y1 !== l.y2)!
    const below = Math.max(stem.y1, stem.y2)
    expect(below).toBeGreaterThan(bar.y + bar.height + 1) // runs past the bar's far end, not back toward zero
    expect(Math.min(stem.y1, stem.y2)).toBeCloseTo(bar.y + bar.height, 5) // starts at the bar's end
    expect(d.lines.some((l) => l.y1 === l.y2 && l.y1 === below && l.x1 < stem.x1 && l.x2 > stem.x1)).toBe(true)
    expect(yAxis(chart).min).toBeLessThanOrEqual(-6) // the axis reaches the outer end
    const above = drawChart({ ...chart, groups: [{ name: 'A', values: [4, 5, 6] }] })
    const up = above.lines.find((l) => l.x1 === l.x2 && l.x1 > above.plot.left + 1 && l.y1 !== l.y2)!
    expect(Math.min(up.y1, up.y2)).toBeLessThan(above.rects[0]!.y)
  })

  it('counts the whisker in the column the width handles use', () => {
    const chart: ChartData = { ...createChart('bar', 'sd'), groups: [{ name: 'A', values: [-4, -5, -6] }], yMin: -8, yMax: 0 }
    const d = drawChart(chart)
    const bar = d.rects[0]!
    expect(d.columns[0]!.y + d.columns[0]!.height).toBeGreaterThan(bar.y + bar.height + 1)
  })
})

describe('significance brackets', () => {
  it("draws black brackets with a dot in each compared group's color at the feet", () => {
    const chart: ChartData = { ...createChart('bar', 'sd'), test: 'anova', showNs: true }
    const feet = (c: ChartData) => drawChart(c).dots.filter((dot) => dot.stroke).map((dot) => dot.fill)
    expect(feet(chart)).toEqual(expect.arrayContaining([chart.colors[0], chart.colors[1]]))
    expect(feet({ ...chart, coloredBrackets: false })).toEqual([])
  })

  /** Groups far apart, so every pair differs; `showNs` draws a bracket for every pair either way. */
  const spread = (kind: ChartData['kind'], count: number, test: ChartData['test']): ChartData => ({
    ...createChart(kind, 'sd'),
    groups: Array.from({ length: count }, (_, i) => ({ name: `G${i + 1}`, values: Array.from({ length: 12 }, (_, j) => 1 + i * 0.6 + ((j % 5) - 2) * 0.05) })),
    test,
    showNs: true,
  })

  /** Each significance label that a line or a foot dot of another bracket runs over. */
  const covered = (chart: ChartData) => {
    const d = drawChart(chart)
    const overlaps = (a: { x1: number; y1: number; x2: number; y2: number }, b: typeof a) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2
    // The bracket lines and foot dots sit outside the plot.
    const outside = (x: number, y: number) => (d.horizontal ? x > d.plot.left + d.plot.width + 0.5 : y < d.plot.top - 0.5)
    const marks = [
      ...d.lines.filter((l) => outside(Math.max(l.x1, l.x2), Math.min(l.y1, l.y2))).map((l) => ({ x1: Math.min(l.x1, l.x2) - 0.5, y1: Math.min(l.y1, l.y2) - 0.5, x2: Math.max(l.x1, l.x2) + 0.5, y2: Math.max(l.y1, l.y2) + 0.5 })),
      ...d.dots.filter((dot) => dot.stroke && outside(dot.x, dot.y)).map((dot) => ({ x1: dot.x - dot.r, y1: dot.y - dot.r, x2: dot.x + dot.r, y2: dot.y + dot.r })),
    ]
    return d.texts
      .filter((t) => t.role.kind === 'stats')
      .filter((t) => {
        // The glyphs: stars and "ns" sit between the baseline and about three quarters of the size above it.
        const width = roughMeasure(t.text, t.size, t.font)
        const left = t.anchor === 'start' ? t.x : t.x - width / 2
        const label = { x1: left, y1: t.y - t.size * 0.75, x2: left + width, y2: t.y }
        return marks.some((m) => overlaps(m, label))
      })
      .map((t) => t.text)
  }

  it('keeps every Tukey label clear of the brackets above it on a four-group bar chart', () => {
    // The bug: the middle of a bracket over three groups is a group, where a bracket one row up put its foot and dot.
    expect(covered(spread('bar', 4, 'anova'))).toEqual([])
  })

  it('keeps labels clear for each multiple-comparison test, group count and orientation', () => {
    for (const kind of ['bar', 'bar-h'] as const)
      for (const test of ['anova', 'control', 'kruskal', 'welchanova'] as const)
        for (const count of [3, 4, 6, 8])
          for (const coloredBrackets of [true, false]) expect(covered({ ...spread(kind, count, test), coloredBrackets }), `${kind} ${test} ${count} groups`).toEqual([])
  })
})

describe('chart size for the page', () => {
  const mm = (value: number) => (value * 96) / 25.4

  it('fills the area inside the 4 mm page margins on a single-, 1.5- or double-column page', () => {
    for (const [width, height] of [[85, 60], [114, 80], [174, 120], [85, 120]] as const) {
      const size = chartSizeForPage({ width: mm(width), height: mm(height) })
      expect(size.width).toBeCloseTo(mm(width - 8))
      expect(size.height).toBeCloseTo(mm(height - 8))
    }
  })

  it('starts at half the page width (at most 85 mm), in the shape of the margin area, when the page already has something', () => {
    for (const [width, height] of [[85, 60], [174, 120]] as const) {
      const size = chartSizeForPage({ width: mm(width), height: mm(height) }, false)
      expect(size.width).toBeCloseTo(Math.min(320, mm(width) / 2))
      expect(size.width / size.height).toBeCloseTo((width - 8) / (height - 8))
    }
  })

  it('stays inside a short, wide page', () => {
    const page = { width: mm(174), height: mm(40) }
    expect(chartSizeForPage(page).height).toBeLessThanOrEqual(page.height * 0.8)
  })
})

describe('graph types', () => {
  const upright = ['bar', 'line', 'scatter', 'point', 'slope', 'dots-bars', 'before-after', 'dots-spread', 'dots-box', 'dots-violin', 'floating', 'box', 'violin'] as const
  const kinds = [...upright, 'bar-h', 'point-h', 'floating-h', 'box-h', 'violin-h'] as const

  it('draws every graph type with a column for each group and no broken numbers', () => {
    for (const kind of kinds) {
      const d = drawChart(createChart(kind, 'sd'))
      expect(d.columns.filter(Boolean), kind).toHaveLength(3)
      const numbers = [...d.rects.flatMap((r) => [r.x, r.y, r.width, r.height]), ...d.dots.flatMap((p) => [p.x, p.y]), ...d.polygons.flatMap((g) => g.points.flatMap((p) => [p.x, p.y]))]
      expect(numbers.every(Number.isFinite), kind).toBe(true)
      expect(chartSvg(createChart(kind, 'sd')).join(''), kind).not.toContain('NaN')
    }
  })

  it('draws a box from the lower to the upper quartile, whatever the error bars say', () => {
    const chart = { ...createChart('box', 'sd'), groups: [{ name: 'A', values: [1, 2, 3, 4, 5] }] }
    const box = drawChart(chart).rects[0]!
    const axis = drawChart({ ...chart, yMin: 0, yMax: 6 })
    const unit = axis.plot.height / 6
    expect(drawChart({ ...chart, yMin: 0, yMax: 6 }).rects[0]!.height).toBeCloseTo(3 * unit, 5) // quartiles 1.5 and 4.5 (rank (n + 1)p)
    expect(drawChart({ ...chart, errorBars: 'none' }).lines).toEqual(drawChart(chart).lines)
    expect(box.height).toBeGreaterThan(0)
  })

  it('draws a raincloud lying down with the cloud above each group and every value as a dot below it, and upright with the cloud on the right', () => {
    const groups = [{ name: 'A', values: [3, 4, 4.5, 5, 6, 7] }, { name: 'B', values: [5, 6, 6.2, 7, 8, null] }]
    for (const kind of ['raincloud-h', 'raincloud'] as const) {
      const d = drawChart({ ...createChart(kind, 'sd'), groups })
      expect(d.dots, kind).toHaveLength(11)
      expect(d.polygons, kind).toHaveLength(2)
      d.columns.forEach((column, i) => {
        const across = (p: { x: number; y: number }) => (kind === 'raincloud-h' ? p.y : p.x)
        const line = across({ x: column!.x + column!.width / 2, y: column!.y + column!.height / 2 })
        const cloud = d.polygons[i]!.points.map(across)
        const rain = d.dots.filter((dot) => dot.fill === groupColor({ ...createChart(kind, 'sd'), groups }, i)).map(across)
        // Lying down "above" is a smaller page y; upright the cloud is to the right, the rain to the left.
        const cloudSide = kind === 'raincloud-h' ? -1 : 1
        expect(cloud.every((c) => (c - line) * cloudSide >= -1e-6), kind).toBe(true)
        expect(rain.every((r) => (r - line) * cloudSide < 0), kind).toBe(true)
      })
    }
  })

  it('joins each row across the groups in before-after', () => {
    const chart = { ...createChart('before-after', 'none'), groups: [{ name: 'Before', values: [1, 2, 3] }, { name: 'After', values: [2, null, 5] }] }
    const d = drawChart(chart)
    expect(d.polylines).toHaveLength(2) // the row with a gap has nothing to join
    expect(d.dots).toHaveLength(5)
  })

  it('shows a violin as a closed outline, and bars start at zero with dots over them', () => {
    expect(drawChart(createChart('violin', 'none')).polygons).toHaveLength(3)
    expect(chartSvg(createChart('violin', 'none')).join('')).toContain('<polygon ')
    expect(yAxis(createChart('dots-bars', 'sd')).min).toBe(0)
    expect(yAxis(createChart('box', 'sd')).min).toBeGreaterThanOrEqual(0)
  })

  it('lets the widest real violin fill its column even when another group has one value or identical values', () => {
    const groups = [{ name: 'A', values: [1, 2, 2.5, 3, 7, 8, 8.5] }, { name: 'B', values: [4] }, { name: 'C', values: [5, 5, 5] }]
    const d = drawChart({ ...createChart('violin', 'none'), groups, yMin: 0, yMax: 10 })
    const xs = d.polygons[0]!.points.map((pt) => pt.x)
    expect((Math.max(...xs) - Math.min(...xs)) / 2).toBeCloseTo(d.columns[0]!.width / 2, 3)
  })

  it('keeps the dots of a spread plot apart', () => {
    const d = drawChart({ ...createChart('dots-spread', 'none'), groups: [{ name: 'A', values: [1, 1, 1, 1.01, 1.02, 0.99] }], width: 400, height: 300 })
    for (const [i, a] of d.dots.entries()) for (const b of d.dots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(2 * a.r - 0.01)
  })

  it('turns a lying-down graph on its side: groups run down the left, values along the bottom', () => {
    const upright = drawChart({ ...createChart('bar', 'none'), yMin: 0, yMax: 3 })
    const lying = drawChart({ ...createChart('bar-h', 'none'), yMin: 0, yMax: 3 })
    expect(lying.horizontal).toBe(true)
    expect(upright.horizontal).toBe(false)
    // Bars grow rightwards from the axis; the taller group's bar is the longer one.
    const bars = lying.rects.slice(0, 3)
    expect(bars.every((b) => b.x === lying.plot.left)).toBe(true)
    expect(bars[1]!.width).toBeGreaterThan(bars[0]!.width)
    // The first group is at the top, and the bars stack down the plot.
    expect(bars[0]!.y).toBeLessThan(bars[1]!.y)
    expect(bars[2]!.y + bars[2]!.height).toBeLessThanOrEqual(lying.plot.top + lying.plot.height)
    // Group names sit left of the axis, the numbers under it.
    const names = lying.texts.filter((t) => t.role.kind === 'group')
    expect(names.every((t) => t.anchor === 'end' && t.x < lying.plot.left)).toBe(true)
    expect(lying.texts.filter((t) => t.role.kind === 'tick').every((t) => t.y > lying.plot.top + lying.plot.height)).toBe(true)
    // The group axis title is turned along the left side; the y title runs along the bottom.
    const lyingTitled = drawChart({ ...createChart('bar-h', 'none'), xTitle: 'Treatment' })
    expect(lyingTitled.texts.find((t) => t.role.kind === 'xTitle')).toMatchObject({ rotate: true })
    expect(lyingTitled.texts.find((t) => t.role.kind === 'yTitle')?.rotate).toBeFalsy()
  })

  it('puts significance brackets to the right of a lying-down graph', () => {
    const chart = { ...createChart('bar-h', 'sd'), groups: [{ name: 'A', values: [1, 1.1, 0.9, 1] }, { name: 'B', values: [5, 5.2, 4.9, 5.1] }], test: 'ttest' as const }
    const d = drawChart(chart)
    const stars = d.texts.find((t) => t.role.kind === 'stats')!
    expect(stars.x).toBeGreaterThan(d.plot.left + d.plot.width)
    expect(stars.x).toBeLessThan(chart.width)
  })

  it('draws a slope with open markers', () => {
    const d = drawChart(createChart('slope', 'sd'))
    expect(d.polylines).toHaveLength(1)
    expect(d.dots.filter((dot) => dot.fill === '#ffffff' && dot.stroke)).toHaveLength(3)
  })
})

describe('error bar whiskers', () => {
  const values = [2, 4, 4, 4, 5, 5, 7, 9]
  const bounds = (errorBars: ChartData['errorBars']) => {
    const chart = { ...createChart('point', errorBars), groups: [{ name: 'A', values }] }
    return errorBounds(chart, values, stats(values)!)
  }

  it('keeps SD and SEM centered on the mean', () => {
    const s = stats(values)!
    expect(bounds('sd')).toEqual({ low: s.mean - s.sd, high: s.mean + s.sd })
    expect(bounds('sem')).toEqual({ low: s.mean - s.sem, high: s.mean + s.sem })
  })

  it('makes a confidence interval from the t quantile, wider at 99% than 95%', () => {
    const s = stats(values)!
    const ci95 = bounds('ci95')!
    expect(ci95.high - s.mean).toBeCloseTo(2.365 * s.sem, 2) // t(0.975, 7 df) = 2.365
    expect(bounds('ci99')!.high).toBeGreaterThan(ci95.high)
    expect(bounds('ci90')!.high).toBeLessThan(ci95.high)
  })

  it('runs range and IQR from real values, uneven around the mean', () => {
    expect(bounds('range')).toEqual({ low: 2, high: 9 })
    expect(bounds('iqr')).toEqual({ low: 4, high: 6.5 }) // quartiles at ranks 2.25 and 6.75, the (n + 1)p rule
  })

  it('centers MAD on the median and draws nothing for None', () => {
    expect(bounds('mad')).toEqual({ low: 4, high: 5 }) // median 4.5, and the median of the distances from it is 0.5
    expect(bounds('none')).toBeUndefined()
  })

  it('draws no whisker for one replicate and keeps old saved values working', () => {
    const one = { ...createChart('point', 'ci95'), groups: [{ name: 'A', values: [3] }] }
    expect(drawChart(one).lines.length).toBe(drawChart({ ...one, errorBars: 'none' }).lines.length)
    const old = { ...createChart('point', 'sem'), groups: [{ name: 'A', values }] }
    expect(drawChart(old).lines.length).toBeGreaterThan(drawChart({ ...old, errorBars: 'none' }).lines.length)
  })
})

describe('labels that fit the chart (BIO-62)', () => {
  const width = (line: string, s: number) => roughMeasure(line, s, 'Inter')
  type Box = { x: number; y: number; width: number; height: number }
  const meets = (p: Box, q: Box) => p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height
  const groupBoxes = (chart: ChartData) => {
    const d = drawChart(chart)
    return d.texts.filter((t) => t.role.kind === 'group').map((t) => ({ t, box: textBox(t, roughMeasure) }))
  }

  it('shrinks group names first, then wraps them, then tilts them, then stands them up', () => {
    expect(fitGroupLabels(['Control', 'Drug A'], 200, 10, width)).toMatchObject({ size: 10, angle: 0 })
    const smaller = fitGroupLabels(['Control group', 'Drug A'], 60, 10, width)
    expect(smaller.angle).toBe(0)
    expect(smaller.size).toBeLessThan(10)
    expect(smaller.lines[0]).toHaveLength(1)
    expect(fitGroupLabels(['Wild-type control mice', 'Drug A'], 60, 10, width).lines[0]).toHaveLength(2)
    expect(fitGroupLabels(['Wildtypecontrolmice', 'Drug'], 40, 10, width).angle).toBe(-45)
    expect(fitGroupLabels(['Wildtypecontrolmice', 'Drug'], 6, 10, width).angle).toBe(-90)
  })

  it('keeps long group names apart and inside the chart, upright and lying down', () => {
    const names = ['Wild-type mice treated with vehicle control (n=8)', 'Knockout mice treated with 10 mg/kg compound', 'Heterozygous littermates, untreated, 12 weeks']
    for (const kind of ['bar', 'bar-h'] as const) {
      const chart = { ...createChart(kind, 'sd', { width: 320, height: 240 }), groups: names.map((name, i) => ({ name, values: [i + 1, i + 2, i + 3] })) }
      const boxes = groupBoxes(chart)
      for (const [i, a] of boxes.entries()) {
        expect(a.box.x).toBeGreaterThanOrEqual(-0.5)
        expect(a.box.x + a.box.width).toBeLessThanOrEqual(chart.width + 0.5)
        for (const b of boxes.slice(i + 1)) if (a.t.angle === undefined && a.t.role.kind === 'group' && b.t.role.kind === 'group' && a.t.role.index !== b.t.role.index) expect(meets(a.box, b.box)).toBe(false)
      }
    }
  })

  it('wraps a long chart name and keeps a long legend inside the chart', () => {
    const groups = Array.from({ length: 12 }, (_, i) => ({ name: `Treatment ${i + 1}`, values: [i, i + 1, i + 2] }))
    const chart = { ...createChart('bar', 'sd', { width: 320, height: 200 }, 'A rather long chart title that goes on and on across the whole figure width'), groups, legend: true }
    const d = drawChart(chart)
    const title = d.texts.filter((t) => t.role.kind === 'title')
    expect(title.length).toBeGreaterThan(1)
    for (const t of [...title, ...d.texts.filter((t) => t.role.kind === 'legend')]) {
      const box = textBox(t, roughMeasure)
      expect(box.x).toBeGreaterThanOrEqual(-0.5)
      expect(box.x + box.width).toBeLessThanOrEqual(chart.width + 0.5)
      expect(box.y + box.height).toBeLessThanOrEqual(chart.height + 0.5)
    }
  })

  it('gives a short axis fewer numbers, so they never touch', () => {
    const chart = { ...createChart('bar', 'none', { width: 320, height: 90 }), groups: [{ name: 'A', values: [3, 4] }, { name: 'B', values: [7, 9] }] }
    const ticks = drawChart(chart).texts.filter((t) => t.role.kind === 'tick').map((t) => t.y).sort((a, b) => a - b)
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBeGreaterThanOrEqual(chart.fontSize)
  })

  it('says when significance brackets crowd the plot, and only then', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ name: `${i}`, values: [i * 10, i * 10 + 0.1, i * 10 - 0.1, i * 10 + 0.2] }))
    expect(drawChart({ ...createChart('bar', 'sd', { width: 420, height: 240 }), groups: many, test: 'anova' }).crowded).toBe(true)
    expect(drawChart({ ...createChart('bar', 'sd', { width: 420, height: 240 }), groups: many.slice(0, 3), test: 'anova' }).crowded).toBe(false)
    expect(drawChart({ ...createChart('bar', 'sd', { width: 420, height: 240 }), groups: many, test: 'none' }).crowded).toBe(false)
    // heightToFit finds the least height that clears it, capped by the room on the page.
    const crowdedChart = { ...createChart('bar', 'sd', { width: 420, height: 240 }), groups: many, test: 'anova' as const }
    const fit = heightToFit(crowdedChart, roughMeasure, 2000)!
    expect(drawChart({ ...crowdedChart, height: fit }).crowded).toBe(false)
    expect(drawChart({ ...crowdedChart, height: fit - 2 }).crowded).toBe(true)
    expect(heightToFit(crowdedChart, roughMeasure, 260)).toBe(260)
    expect(heightToFit({ ...crowdedChart, test: 'none' }, roughMeasure, 2000)).toBeUndefined()
    // The same brackets on a chart tall enough to keep the plot readable: no hint.
    expect(drawChart({ ...createChart('bar', 'sd', { width: 420, height: 720 }), groups: many, test: 'anova' }).crowded).toBe(false)
  })
})

describe('pasting names over the whole table', () => {
  it('replaces every group when a block with names is pasted at the top-left cell, and only fills cells elsewhere', () => {
    const chart = createChart('bar', 'sd')
    const block = 'Ctl\tDrug\n1\t2\n3\t4'
    expect(pasteInto(chart, block).groups.map((g) => g.name)).toEqual(['Ctl', 'Drug'])
    const inner = pasteInto(chart, block, { r: 1, c: 1 })
    expect(inner.groups.length).toBe(chart.groups.length)
  })
})

describe('removing a group', () => {
  const colorsOf = (chart: ChartData) => chart.groups.map((_, i) => groupColor(chart, i))

  it('takes its color with it, so the others keep theirs (BIO-164)', () => {
    const chart = createChart('bar', 'sd')
    const before = colorsOf(chart)
    expect(colorsOf(removeGroup(chart, 0))).toEqual([before[1], before[2]])
    expect(colorsOf(removeGroup(chart, 1))).toEqual([before[0], before[2]])
  })

  it('on an XY chart, whose first column is x, takes the removed series’ color (BIO-164)', () => {
    const chart: ChartData = { ...createChart('xy', 'sd'), groups: ['x', 'a', 'b', 'c'].map((name) => ({ name, values: [1] })) }
    const seriesColors = (c: ChartData) => c.groups.slice(1).map((_, i) => groupColor(c, i))
    const [a, , c] = seriesColors(chart)
    expect(seriesColors(removeGroup(chart, 2))).toEqual([a, c])
  })
})

describe('shaded error band (BIO-229)', () => {
  const line = (patch: Partial<ChartData> = {}): ChartData => ({
    ...createChart('line', 'sd'),
    groups: [
      { name: '0', values: [1, 2, 3] },
      { name: '1', values: [2, 3, 4] },
      { name: '2', values: [] },
      { name: '3', values: [4, 5, 6] },
      { name: '4', values: [5, 7, 9] },
    ],
    ...patch,
  })

  it('draws a line chart\'s error as a band under the line instead of whiskers, broken at an empty group', () => {
    const bars = drawChart(line())
    const band = drawChart(line({ errorStyle: 'band' }))
    expect(bars.bands).toBeUndefined()
    // Two runs of means with an error each (groups 0-1 and 3-4), each a band along its top and back along its bottom.
    expect(band.bands?.map((b) => b.points.length)).toEqual([4, 4])
    expect(band.lines.length).toBeLessThan(bars.lines.length)
    expect(band.polylines).toEqual(bars.polylines)
    const svg = chartSvg(line({ errorStyle: 'band' })).join('')
    expect(svg.indexOf('stroke="none"')).toBeLessThan(svg.indexOf('<polyline'))
  })

  it('keeps whiskers for figures saved before the band, and on charts that cannot band', () => {
    expect(drawChart(line({ errorStyle: undefined }))).toEqual(drawChart(line({ errorStyle: 'bars' })))
    expect(drawChart({ ...line({ errorStyle: 'band' }), kind: 'point' }).bands).toBeUndefined()
  })
})
