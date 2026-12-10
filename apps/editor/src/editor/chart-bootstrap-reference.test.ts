/*
 * The estimation plot's mean difference and bootstrap BCa 95% CI against DABEST's method.
 * stats-fixtures/bootstrap-reference.json comes from scripts/stats-reference/make_bootstrap_reference.py
 * (DABEST's unpaired mean difference written out in numpy: 5000 resamples, seed 12345, BCa).
 *
 * Tolerances: the difference is exact (1e-9). On the same 5000 resamples and jackknife values the
 * interval code must give DABEST's ends exactly. Our resamples come from another random number
 * generator, so the whole bootstrap can only match up to the luck of the draw: each end within 0.15
 * standard errors of the 200 000-resample interval (an end's spread over seeds is about 0.05 standard
 * errors at 5000 resamples, so that is 3 spreads) and within 0.25 of DABEST's own 5000-resample ends
 * (both are drawn by luck: 3.5 times the spread of their difference).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { bcaInterval, meanDifference } from './chart-estimation'

type Case = {
  name: string
  note: string
  control: number[]
  test: number[]
  difference: number
  low: number
  high: number
  bias: number
  acceleration: number
  limitLow: number
  limitHigh: number
  se: number
  samples?: number[]
  jackknife?: number[]
}
const reference = JSON.parse(readFileSync(join(import.meta.dirname, 'stats-fixtures', 'bootstrap-reference.json'), 'utf8')) as { cases: Case[] }

describe('estimation plot bootstrap against DABEST', () => {
  for (const c of reference.cases) {
    it(`${c.name}: ${c.note}`, () => {
      const r = meanDifference(c.control, c.test)!
      expect(Math.abs(r.difference - c.difference)).toBeLessThanOrEqual(1e-9)
      expect(Math.abs(r.low - c.limitLow) / c.se, `low ${r.low} vs ${c.limitLow}`).toBeLessThanOrEqual(0.15)
      expect(Math.abs(r.high - c.limitHigh) / c.se, `high ${r.high} vs ${c.limitHigh}`).toBeLessThanOrEqual(0.15)
      expect(Math.abs(r.low - c.low) / c.se, `low ${r.low} vs DABEST ${c.low}`).toBeLessThanOrEqual(0.25)
      expect(Math.abs(r.high - c.high) / c.se, `high ${r.high} vs DABEST ${c.high}`).toBeLessThanOrEqual(0.25)
    })
  }

  it('reads the same interval as DABEST off the same resamples', () => {
    const c = reference.cases.find((k) => k.samples)!
    const r = bcaInterval(c.samples!, c.difference, c.jackknife!)
    expect(r.bias).toBeCloseTo(c.bias, 12)
    expect(r.acceleration).toBeCloseTo(c.acceleration, 12)
    expect(r.low).toBe(c.low)
    expect(r.high).toBe(c.high)
  })
})

describe('estimation plot bootstrap', () => {
  const control = [131, 135, 142, 150, 138, 144, 129, 147]
  const drug = [125, 130, 128, 141, 122, 133, 136]

  it('gives the same interval every time for the same numbers, so the figure never changes on a redraw', () => {
    const first = meanDifference(control, drug)!
    const again = meanDifference([...control], [...drug])!
    const other = meanDifference(control, drug, 5000, 99)!
    expect([again.low, again.high]).toEqual([first.low, first.high])
    expect(Array.from(again.samples)).toEqual(Array.from(first.samples))
    expect([other.low, other.high]).not.toEqual([first.low, first.high])
  })

  it('needs two values in each group', () => {
    expect(meanDifference([1], [2, 3])).toBeUndefined()
    expect(meanDifference([1, 2], [3, 4])).toBeDefined()
  })
})
