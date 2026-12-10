import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { minusLog10, volcanoClass, volcanoScene, type VolcanoSettings } from './chart-volcano'
import { placeNames } from './chart-xy'

const volcano = (folds: (number | null)[], ps: (number | null)[], names: string[] = [], settings: Partial<VolcanoSettings> = {}): ChartData => {
  const chart = createChart('volcano', 'none', { width: 420, height: 320 }, '')
  return { ...chart, groups: [{ name: 'log2FC', values: folds }, { name: 'p', values: ps }], rowNames: names, volcano: { ...chart.volcano!, ...settings } }
}

describe('Volcano plots', () => {
  it('turns p values into −log10 p, keeps a column that already holds them, and draws p = 0 at the top', () => {
    expect(minusLog10([0.1, 0.001, null, -0.2]).values).toEqual([1, 3, null, null])
    // A value over 1 can't be a p value, so the column is −log10 p already.
    expect(minusLog10([2, 0.5, 7])).toMatchObject({ values: [2, 0.5, 7], already: true })
    const zero = minusLog10([0, 1e-8, 0.5])
    expect(zero.zeros).toBe(1)
    expect(zero.values[0]).toBeCloseTo(8, 9)
    const scene = volcanoScene(volcano([2, 2, 0], [0, 1e-8, 0.5]))
    expect(scene.notes.join(' ')).toContain('1 p value of 0')
  })

  it('notes when one p value above 1 makes the whole column read as −log10 p (BIO-276)', () => {
    const scene = volcanoScene(volcano([2, -2, 0.1], [1.7, 0.01, 0.5]))
    expect(scene.notes).toContain('p values above 1 found: all values read as −log10 p')
    expect(volcanoScene(volcano([2, -2, 0.1], [0.001, 0.01, 0.5])).notes).toEqual([])
  })

  it('keeps gene names off the dashed cut-off lines (BIO-276)', () => {
    // Two genes just right of the +1 line and one just below the p line, named: each name box clears every line.
    const chart = volcano([1.05, 1.1, -1.05], [1e-8, 1e-6, 1e-7], ['LONGGENENAME1', 'LONGGENENAME2', 'LONGGENENAME3'], { top: 3 })
    const d = drawChart(chart)
    const lines = d.lines.filter((l) => l.dash)
    expect(lines.length).toBe(3)
    const labels = d.texts.filter((t) => t.text.startsWith('LONGGENENAME'))
    expect(labels.length).toBeGreaterThan(0)
    for (const label of labels) {
      const size = label.size
      const box = { x1: label.x, x2: label.x + label.text.length * size * 0.5, y1: label.y - size, y2: label.y }
      for (const l of lines) {
        const vertical = l.x1 === l.x2
        const crosses = vertical ? l.x1 > box.x1 && l.x1 < box.x2 && l.y2 > box.y1 && l.y1 < box.y2 : l.y1 > box.y1 && l.y1 < box.y2 && l.x2 > box.x1 && l.x1 < box.x2
        expect(crosses).toBe(false)
      }
    }
  })

  it('placeNames steers clear of obstacle boxes', () => {
    const names = [{ x: 100, y: 100, text: 'ABCDEFGH' }]
    const plot = { x1: 0, y1: 0, x2: 300, y2: 300 }
    const width = (t: string) => t.length * 5
    const free = placeNames(names, plot, 9, width)
    expect(free[0]?.box.x1).toBeGreaterThan(100)
    // A vertical wall just right of the dot pushes the name away from it.
    const wall = { x1: 105, y1: 0, x2: 107, y2: 300 }
    const placed = placeNames(names, plot, 9, width, 3, [wall])
    expect(placed).toHaveLength(1)
    const b = placed[0]!.box
    expect(b.x1 < wall.x2 && wall.x1 < b.x2).toBe(false)
  })

  it('colors a gene up or down only past both cut-offs, the cut-offs themselves included', () => {
    const s = { foldCut: 1, pCut: 0.05 }
    expect(volcanoClass(1, -Math.log10(0.05), s)).toBe('up')
    expect(volcanoClass(-1.5, 4, s)).toBe('down')
    expect(volcanoClass(3, 1, s)).toBe('none') // p = 0.1: not sure enough
    expect(volcanoClass(0.5, 10, s)).toBe('none') // sure, but too small a change
    const scene = volcanoScene(volcano([3, -3, 0.2, 3], [1e-5, 1e-4, 1e-9, 0.2]))
    expect(scene.series.map((sr) => sr.name)).toEqual(['Not significant (2)', 'Down (1)', 'Up (1)'])
    const d = drawChart(volcano([3, -3, 0.2, 3], [1e-5, 1e-4, 1e-9, 0.2]))
    // The dashed cut-offs: two up the plot at ±1, one across at −log10 0.05.
    expect(d.lines.filter((l) => l.dash && l.x1 === l.x2)).toHaveLength(2)
    expect(d.lines.filter((l) => l.dash && l.y1 === l.y2)).toHaveLength(1)
  })

  it('names the top genes by p and the picked ones, and never two in the same place', () => {
    const folds = [4, 3.9, 4.1, -4, 0.1, 2]
    const ps = [1e-10, 1e-10, 1e-10, 1e-6, 0.5, 0.01]
    const names = ['A', 'B', 'C', 'D', 'PICK', 'E']
    const scene = volcanoScene(volcano(folds, ps, names, { top: 2, picked: 'pick, nothere' }))
    // The picked gene first, then the two smallest p values (a tie goes to the bigger change); 'nothere' matches no gene.
    expect(scene.names.map((n) => n.text)).toEqual(['PICK', 'C', 'A'])
    const d = drawChart(volcano(folds, ps, names, { top: 6 }))
    const labels = d.texts.filter((t) => ['A', 'B', 'C', 'D', 'E'].includes(t.text))
    expect(labels.length).toBeGreaterThan(2)
  })

  it('places names so their boxes never overlap, leaving out a name with no room', () => {
    // Fifty names on almost the same spot: each placed box is clear of every other, inside the plot.
    const names = Array.from({ length: 50 }, (_, i) => ({ x: 100 + (i % 5), y: 100 + (i % 7), text: `GENE${i}` }))
    const plot = { x1: 0, y1: 0, x2: 200, y2: 200 }
    const placed = placeNames(names, plot, 9, (t) => t.length * 5)
    expect(placed.length).toBeGreaterThan(5)
    expect(placed.length).toBeLessThan(50)
    for (const [i, a] of placed.entries()) {
      expect(a.box.x1).toBeGreaterThanOrEqual(0)
      expect(a.box.x2).toBeLessThanOrEqual(200)
      for (const b of placed.slice(i + 1)) expect(a.box.x1 < b.box.x2 && b.box.x1 < a.box.x2 && a.box.y1 < b.box.y2 && b.box.y1 < a.box.y2).toBe(false)
    }
  })

  it('stays quick with 20,000 genes, drawing far fewer dots than genes', () => {
    let seed = 1
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const folds = Array.from({ length: 20_000 }, () => (random() - 0.5) * 8)
    const ps = Array.from({ length: 20_000 }, () => random() ** 3)
    const names = folds.map((_, i) => `G${i}`)
    const start = performance.now()
    const chart = volcano(folds, ps, names, { top: 30 })
    const d = drawChart(chart)
    chartSvg(chart)
    expect(performance.now() - start).toBeLessThan(1500)
    expect(d.dots.length).toBeLessThan(20_000)
    expect(d.dots.length).toBeGreaterThan(1000)
  })
})
