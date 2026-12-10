import { describe, expect, it } from 'vitest'

import { colorScale, EMPTY_FILL, textColorOn } from './chart-color-scale'
import { correlationMatrix, heatmapMatrix, heatmapOrder, heatmapSettings, parseMatrix, pasteHeatmap, pearson, spearman } from './chart-heatmap'
import { createChart, drawChart, type ChartData } from './chart-model'

const heatmap = (patch: Partial<ChartData> = {}): ChartData => ({ ...createChart('heatmap', 'sd', { width: 320, height: 240 }, ''), ...patch })

describe('heatmap correlations', () => {
  it('match known Pearson and Spearman values, ties sharing their rank', () => {
    // r = 6 / √60; ρ (y has ties: 4, 4 and 5, 5) = 7 / √90.
    expect(pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(0.7745966692, 9)
    expect(spearman([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(0.7378647874, 9)
    expect(pearson([1, 2, 3], [6, 4, 2])).toBeCloseTo(-1, 12)
    // Spearman only sees the order: any rising curve is 1.
    expect(spearman([1, 2, 3, 4], [1, 8, 27, 64])).toBeCloseTo(1, 12)
    // No spread, or under two pairs: nothing to say.
    expect(pearson([1, 2, 3], [5, 5, 5])).toBeNull()
    expect(pearson([1, null, 3], [null, 2, 7])).toBeNull()
  })

  it('makes a symmetric matrix with 1 on the diagonal, using only the rows both columns have', () => {
    const m = correlationMatrix([[1, 2, 3, 4, null], [2, 4, 6, 8, 100], [4, 3, 2, 1, 0]], 'pearson')
    expect(m.map((row) => row.map((v) => (v === null ? null : Number(v.toFixed(6)))))).toEqual([
      [1, 1, -1],
      [1, 1, -0.743294],
      [-1, -0.743294, 1],
    ])
  })
})

describe('color scale', () => {
  it('puts the scale’s end colors at the range’s ends and the white middle at the center', () => {
    const viridis = colorScale({ scale: 'viridis', min: null, max: null }, [3, 7, 5])
    expect([viridis.min, viridis.max]).toEqual([3, 7])
    expect(viridis.color(3)).toBe('#440154')
    expect(viridis.color(7)).toBe('#fde725')
    expect(viridis.color(99)).toBe('#fde725')
    const two = colorScale({ scale: 'blue-red', min: -1, max: 1 }, [])
    expect(two.color(-1)).toBe('#2166ac')
    expect(two.color(0)).toBe('#f7f7f7')
    expect(two.color(1)).toBe('#b2182b')
    expect(two.color(null)).toBe(EMPTY_FILL)
  })

  it('keeps a two-sided range symmetric round its center unless told not to', () => {
    expect(colorScale({ scale: 'blue-red', min: null, max: null }, [-0.2, 0.8])).toMatchObject({ min: -0.8, max: 0.8, center: 0 })
    expect(colorScale({ scale: 'blue-red', min: -0.5, max: 1 }, [])).toMatchObject({ min: -1, max: 1 })
    expect(colorScale({ scale: 'blue-red', min: null, max: null, center: 1 }, [0, 4])).toMatchObject({ min: -2, max: 4 })
    // Not symmetric: each side stretches to its own end, and the center still gets the middle color.
    const lopsided = colorScale({ scale: 'blue-red', min: -0.2, max: 0.8, symmetric: false }, [])
    expect([lopsided.min, lopsided.max]).toEqual([-0.2, 0.8])
    expect(lopsided.color(0)).toBe('#f7f7f7')
    expect(lopsided.color(-0.2)).toBe('#2166ac')
  })
})

describe('drawing a heatmap', () => {
  it('prints values in white or black, whichever reads better on the cell, and leaves empty cells blank and gray', () => {
    expect(textColorOn('#440154')).toBe('#ffffff')
    expect(textColorOn('#fde725')).toBe('#000000')
    const chart = heatmap({
      groups: [
        { name: 'A', values: [0, 10] },
        { name: 'B', values: [null, 5] },
      ],
      rowNames: ['x', 'y'],
      heatmap: { ...heatmap().heatmap!, cellValues: true, decimals: 1 },
    })
    const d = drawChart(chart)
    const cells = d.rects.slice(0, 4)
    expect(cells.map((r) => r.fill)).toEqual(['#440154', EMPTY_FILL, '#fde725', '#21918c'])
    const printed = d.texts.filter((t) => /^\d+\.\d$/.test(t.text))
    expect(printed.map((t) => [t.text, t.color])).toEqual([
      ['0.0', '#ffffff'],
      ['10.0', '#000000'],
      ['5.0', '#000000'],
    ])
    // Row names on the left, column names under the grid.
    expect(d.texts.filter((t) => t.anchor === 'end').map((t) => t.text)).toEqual(['x', 'y'])
    expect(d.texts.filter((t) => t.role.kind === 'group').map((t) => t.text)).toEqual(['A', 'B'])
  })

  it('draws a correlation matrix with its color bar titled', () => {
    const chart = heatmap({ heatmap: { ...heatmap().heatmap!, values: 'pearson', scale: 'blue-red', barTitle: 'Pearson r' } })
    const d = drawChart(chart)
    // Four columns: a 4 × 4 grid, the diagonal the deepest red.
    expect(d.rects[0]?.fill).toBe('#b2182b')
    expect(d.rects[5]?.fill).toBe('#b2182b')
    const ticks = d.texts.filter((t) => t.role.kind === 'tick').map((t) => t.text)
    expect(ticks).toEqual(expect.arrayContaining(['-1', '0', '1']))
    expect(d.texts.find((t) => t.text === 'Pearson r')?.rotate).toBe(true)
  })
})

describe('clustered heatmap', () => {
  it('puts alike rows and columns together, draws both trees, and keeps names pointing at their own data', () => {
    const base = heatmap()
    const chart = heatmap({ heatmap: { ...heatmapSettings(base), clusterRows: true, clusterColumns: true } })
    const d = drawChart(chart)
    const rowNames = d.texts.filter((t) => t.role.kind === 'tick' && base.rowNames?.includes(t.text)).sort((a, b) => a.y - b.y)
    // GAPDH, ACTB and SOX2 are high in the controls; IL6, TNF and CXCL8 in the treated: each trio sits together.
    const top3 = rowNames.slice(0, 3).map((t) => t.text).sort()
    expect([['ACTB', 'GAPDH', 'SOX2'], ['CXCL8', 'IL6', 'TNF']]).toContainEqual(top3)
    // One bracket per merge: 5 for six rows, 3 for four columns.
    expect(d.polylines).toHaveLength(8)
    // The rows' tree is left of the cells, their names right of them; the columns' tree above the cells.
    const cellsLeft = Math.min(...d.rects.slice(0, 24).map((r) => r.x))
    const cellsTop = Math.min(...d.rects.slice(0, 24).map((r) => r.y))
    expect(rowNames.every((t) => t.x > cellsLeft + d.plot.width && t.anchor === 'start')).toBe(true)
    expect(d.polylines.every((l) => l.points.every((p) => p.x < cellsLeft || p.y < cellsTop))).toBe(true)
    // A column name's role still names its own group, wherever it is drawn.
    for (const t of d.texts.filter((t) => t.role.kind === 'group')) expect(chart.groups[(t.role as { index: number }).index]?.name).toBe(t.text)
  })

  it('clusters z-scored rows when asked, and draws nothing extra when off', () => {
    const plain = drawChart(heatmap())
    expect(plain.polylines).toHaveLength(0)
    const z = heatmap({ heatmap: { ...heatmapSettings(heatmap()), zScore: true } })
    expect(heatmapMatrix(z).cells[0]?.reduce((s, v) => (s ?? 0) + (v ?? 0), 0)).toBeCloseTo(0, 9)
    expect(heatmapOrder(z).rowTree).toBeNull()
  })
})

describe('heatmap data', () => {
  it('reads a pasted block with column names along the top and row names down the side', () => {
    const block = 'Gene\tS1\tS2\nTP53\t1,5\t2\nMYC\t\t-3\n'
    expect(parseMatrix(block)).toEqual({
      groups: [
        { name: 'S1', values: [1.5, null] },
        { name: 'S2', values: [2, -3] },
      ],
      rowNames: ['TP53', 'MYC'],
      header: true,
    })
    const pasted = pasteHeatmap(heatmap(), block, { r: 0, c: 0 })
    expect(pasted.rowNames).toEqual(['TP53', 'MYC'])
    expect(pasted.groups.map((g) => g.name)).toEqual(['S1', 'S2'])
  })

  it('leaves other kinds of chart as they were', () => {
    const bar = createChart('bar', 'sd')
    expect(bar).not.toHaveProperty('rowNames')
    expect(bar).not.toHaveProperty('heatmap')
    const d = drawChart(bar)
    expect(d.columns).toHaveLength(3)
    expect(d.rects).toHaveLength(3)
    // A plain block pasted into a heatmap still fills cells as in any chart.
    expect(pasteHeatmap(heatmap(), '1\t2', { r: 1, c: 1 }).groups[1]?.values[1]).toBe(1)
  })
})
