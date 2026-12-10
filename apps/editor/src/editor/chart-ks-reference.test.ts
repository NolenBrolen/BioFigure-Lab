/*
 * The two-sample Kolmogorov–Smirnov test (cumulative distribution chart) against scipy.
 * stats-fixtures/ks-reference.json comes from scripts/stats-reference/make_ks_reference.py
 * (scipy.stats.ks_2samp, two-sided, method 'auto').
 *
 * Tolerances: D is exact (relative 1e-12). An exact p: |diff| <= 1e-9 + 1e-6 * p, as in
 * chart-stats-reference.test.ts. Above 4 million pairs the app uses the Kolmogorov
 * distribution with Stephens' correction while scipy still counts exactly: relative 5%,
 * which still reads the same to the 3 digits the note shows in most cases.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ksTest } from './chart-distribution'

type Case = { name: string; note: string; a: number[]; b: number[]; d: number; p: number; method: string }
const reference = JSON.parse(readFileSync(join(import.meta.dirname, 'stats-fixtures', 'ks-reference.json'), 'utf8')) as { cases: Case[] }

describe('Kolmogorov–Smirnov test against scipy', () => {
  for (const c of reference.cases) {
    it(`${c.name}: ${c.note}`, () => {
      const result = ksTest(c.a, c.b)!
      expect(Math.abs(result.d - c.d)).toBeLessThanOrEqual(1e-12 + 1e-12 * c.d)
      if (result.exact) expect(Math.abs(result.p - c.p), `p ${result.p} vs ${c.method} ${c.p}`).toBeLessThanOrEqual(1e-9 + 1e-6 * c.p)
      else expect(Math.abs(result.p - c.p) / c.p, `p ${result.p} vs ${c.method} ${c.p}`).toBeLessThanOrEqual(0.05)
    })
  }
})
