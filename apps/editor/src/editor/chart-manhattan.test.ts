import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { chromosomeName, manhattanScene, type ManhattanSettings } from './chart-manhattan'
import { xyAxes } from './chart-xy'

const manhattan = (chromosomes: number[], positions: number[], ps: number[], names: string[] = [], settings: Partial<ManhattanSettings> = {}): ChartData => {
  const chart = createChart('manhattan', 'none', { width: 560, height: 300 }, '')
  return {
    ...chart,
    groups: [
      { name: 'Chromosome', values: chromosomes },
      { name: 'Position', values: positions },
      { name: 'p', values: ps },
    ],
    rowNames: names,
    manhattan: { ...chart.manhattan!, ...settings },
  }
}

describe('Manhattan plots', () => {
  it('lays chromosomes end to end in order of number, names them under their middles, X for 23, and alternates their colors', () => {
    const chart = manhattan([2, 1, 23, 1, 2], [500, 1000, 200, 100, 300], [0.5, 0.01, 0.2, 1e-3, 0.9])
    const scene = manhattanScene(chart)
    const axis = xyAxes(chart, 5, 5, scene).x
    expect(axis.names).toEqual(['1', '2', 'X'])
    expect(chromosomeName(26)).toBe('MT')
    // Chromosome 1 is 1000 long, so its middle is at 500; chromosome 2 starts after it (and a small gap).
    expect(axis.ticks[0]).toBe(500)
    const [odd, even] = scene.series
    expect(odd!.points.map((p) => p.row).sort()).toEqual([1, 2, 3]) // chromosomes 1 and X (first and third)
    expect(even!.points.every((p) => p.x > 1000)).toBe(true)
    expect(odd!.color).not.toBe(even!.color)
    // −log10 p, shared with the volcano plot.
    expect(odd!.points.find((p) => p.row === 3)?.y).toBeCloseTo(3, 9)
  })

  it('says how many rows are left out and how many p values of 0 are drawn at the top (BIO-276)', () => {
    const chart = manhattan([1, 1, 1, 1, 1], [100, 200, 300, 400, 500], [0.01, 0, -0.5, 0.2, 0.3])
    // Row 3 has a negative p: left out; row 5 gets its p blanked below.
    const blank: ChartData = { ...chart, groups: chart.groups.map((g, i) => (i === 2 ? { ...g, values: [0.01, 0, -0.5, 0.2, null] } : g)) }
    expect(manhattanScene(blank).notes).toEqual(['2 rows left out (missing or invalid chromosome, position or p value)', '1 p value of 0 drawn at the top'])
    // Every row drawn: nothing to report.
    expect(manhattanScene(manhattan([1, 1, 1], [10, 20, 30], [0.1, 0.2, 0.3])).notes).toEqual([])
  })

  it('draws the genome-wide and suggestive lines, and names the strongest variant of each tower only', () => {
    const chart = manhattan([1, 1, 1, 2], [1_000_000, 1_000_500, 5_000_000, 2_000_000], [1e-12, 1e-11, 1e-9, 1e-3], ['a', 'b', 'c', 'd'], { top: 3 })
    const scene = manhattanScene(chart)
    expect(scene.across.map((g) => g.value)).toEqual([5, -Math.log10(5e-8)])
    // b sits 500 bp from a, in the same tower; d is the next strongest elsewhere.
    expect(scene.names.map((n) => n.text)).toEqual(['a', 'c', 'd'])
    expect(manhattanScene({ ...chart, manhattan: { ...chart.manhattan!, lines: false } }).across).toHaveLength(0)
  })

  it('falls back to weaker variants when too few clear the lines, and skips unnamed ones', () => {
    const chart = manhattan([1, 2, 3, 4], [10, 10, 10, 10], [1e-3, 1e-2, 0.5, 1e-4], ['a', 'b', 'c', ''], { top: 3 })
    expect(manhattanScene(chart).names.map((n) => n.text)).toEqual(['a', 'b', 'c'])
  })

  it('draws 500,000 variants without freezing: one pass, and thinned to the dots that show', () => {
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const n = 500_000
    const chromosomes = Array.from({ length: n }, (_, i) => 1 + Math.floor((i / n) * 22))
    const positions = Array.from({ length: n }, (_, i) => ((i * 22) % n) * 500)
    const ps = Array.from({ length: n }, () => random())
    const names = Array.from({ length: n }, (_, i) => `rs${i}`)
    const chart = manhattan(chromosomes, positions, ps, names, { top: 5 })
    const start = performance.now()
    const d = drawChart(chart)
    const drawn = performance.now() - start
    const svg = chartSvg(chart).join('')
    const total = performance.now() - start
    // Measured on the owner's PC: about 0.5 s to draw and 0.75 s with the SVG; the limits leave room for a slow test machine.
    expect(drawn).toBeLessThan(4000)
    expect(total).toBeLessThan(8000)
    expect(d.dots.length).toBeLessThan(60_000)
    expect(svg).not.toContain('NaN')
    console.info(`Manhattan, ${n} variants: drawn in ${Math.round(drawn)} ms, with SVG ${Math.round(total)} ms, ${d.dots.length} dots`)
  })
})
