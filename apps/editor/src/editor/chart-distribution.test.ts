import { describe, expect, it } from 'vitest'

import { autoBinWidth, beeswarm, binCounts, binsFor, boxStats, densityCurve, ecdf, ksTest, quantile, tint, violinProfile } from './chart-distribution'

describe('chart distribution', () => {
  it('finds quartiles between neighboring values, by rank (n + 1)p', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5)
    expect(boxStats([4, 1, 3, 2, 5])).toEqual({ min: 1, q1: 1.5, median: 3, q3: 4.5, max: 5 })
    expect(boxStats([])).toBeUndefined()
  })

  it('outlines a violin from the smallest to the largest value, widest where values crowd', () => {
    const profile = violinProfile([1, 1.1, 1.2, 1.1, 3])
    expect(profile[0]!.value).toBe(1)
    expect(profile.at(-1)!.value).toBe(3)
    const widest = profile.reduce((a, b) => (b.density > a.density ? b : a))
    expect(widest.value).toBeLessThan(1.6)
    expect(violinProfile([2, 2])).toEqual([{ value: 2, density: 1 }])
  })

  it('mixes a color with white', () => {
    expect(tint('#000000', 0.5)).toBe('#808080')
    expect(tint('#0072b2', 0)).toBe('#0072b2')
    expect(tint('red', 0.5)).toBe('red')
  })

  it('places level dots side by side, staying within reach', () => {
    const offsets = beeswarm([50, 50, 50], 3, 20)
    expect(new Set(offsets).size).toBe(3)
    expect(offsets.every((o) => Math.abs(o) <= 20)).toBe(true)
  })

  it('cuts values into tidy bins of one width, a value on an edge going in the bin above', () => {
    const bins = binsFor([0.4, 3, 5, 9.9, 10], 5)
    expect(bins).toEqual({ start: 0, width: 5, count: 3 })
    expect(binCounts([0.4, 3, 5, 9.9, 10], bins)).toEqual([2, 2, 1])
    // Negative values start on a whole multiple of the width too.
    expect(binsFor([-7, 2], 5).start).toBe(-10)
    // A typed width far too small for the data is widened to at most 200 bins.
    expect(binsFor([0, 1000], 0.001).count).toBeLessThanOrEqual(201)
  })

  it('picks a tidy automatic bin width that gives a sensible number of bins', () => {
    const values = Array.from({ length: 500 }, (_, i) => 100 + 30 * Math.sin(i * 12.9898) * Math.cos(i * 4.1414))
    const width = autoBinWidth(values)
    expect([1, 2, 2.5, 5].some((m) => Math.abs(width / 10 ** Math.floor(Math.log10(width)) - m) < 1e-9)).toBe(true)
    const { count } = binsFor(values, null)
    expect(count).toBeGreaterThanOrEqual(8)
    expect(count).toBeLessThanOrEqual(40)
  })

  it('makes a density curve whose area is about 1', () => {
    const curve = densityCurve([1, 2, 2.5, 3, 4, 6], -10, 20, 600)
    const step = 30 / 600
    expect(curve.reduce((a, p) => a + p.density * step, 0)).toBeCloseTo(1, 3)
    expect(densityCurve([2, 2, 2], 0, 4)).toEqual([])
  })

  it('steps the cumulative distribution up at each distinct value, ties in one step', () => {
    expect(ecdf([3, 1, 2, 2])).toEqual([
      { value: 1, share: 0.25 },
      { value: 2, share: 0.75 },
      { value: 3, share: 1 },
    ])
  })

  it('finds the Kolmogorov–Smirnov D as the widest gap between the two curves', () => {
    expect(ksTest([1, 2, 3], [4, 5, 6])).toMatchObject({ d: 1, exact: true })
    expect(ksTest([1, 2], [1, 2])).toMatchObject({ d: 0, p: 1 })
    expect(ksTest([], [1])).toBeUndefined()
  })
})
