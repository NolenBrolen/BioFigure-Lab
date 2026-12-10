/**
 * The two-way ANOVA behind grouped bars (BIO-224) against reference numbers:
 * stats-fixtures/twoway-reference.json, written by scripts/stats-reference/make_twoway.py
 * (statsmodels' type III ANOVA table; the post tests from scipy with the model's
 * residual mean square). F and the mean square to 1e-9 relative, p values to 1e-6
 * relative (jStat's F and studentized range tables), Tukey's p to 1e-4 absolute
 * (jStat integrates the studentized range less finely than scipy).
 */
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { runTwoWay, twoWayAnova } from './chart-stats'

type Effect = { name: string; ss: number; df: number; f: number; p: number }
type Case = { name: string; cells: number[][][]; effects: Effect[]; mse: number; dfError: number; comparisons: { a: number; b: number; p: number }[] }

const reference = JSON.parse(readFileSync(new URL('./stats-fixtures/twoway-reference.json', import.meta.url), 'utf8')) as { cases: Case[] }

const near = (app: number, ref: number, rel: number, abs = 0) => Math.abs(app - ref) <= abs + rel * Math.abs(ref)

describe('two-way ANOVA against statsmodels and scipy', () => {
  it.each(reference.cases.map((c) => [c.name, c] as const))('%s', (_name, ref) => {
    const anova = twoWayAnova(ref.cells)
    expect(anova).toBeDefined()
    expect(anova!.dfError).toBe(ref.dfError)
    expect(near(anova!.mse, ref.mse, 1e-9)).toBe(true)
    ref.effects.forEach((want, i) => {
      const got = anova!.effects[i]!
      expect(got.df, `${want.name} df`).toBe(want.df)
      expect(near(got.ss, want.ss, 1e-8, 1e-12), `${want.name} SS: app ${got.ss}, reference ${want.ss}`).toBe(true)
      expect(near(got.f, want.f, 1e-8), `${want.name} F: app ${got.f}, reference ${want.f}`).toBe(true)
      expect(near(got.p, want.p, 1e-6, 1e-12), `${want.name} p: app ${got.p}, reference ${want.p}`).toBe(true)
    })
    const tukey = ref.cells[0]!.length > 2
    const result = runTwoWay(ref.cells)
    expect(result?.comparisons).toHaveLength(ref.comparisons.length)
    ref.comparisons.forEach((want) => {
      const got = result!.comparisons.find((c) => c.a === want.a && c.b === want.b)
      expect(got, `comparison ${want.a}-${want.b}`).toBeDefined()
      const ok = tukey ? near(got!.p, want.p, 0, 1e-4) : near(got!.p, want.p, 1e-6, 1e-12)
      expect(ok, `comparison ${want.a}-${want.b}: app p ${got!.p}, reference ${want.p}`).toBe(true)
    })
  })
})
