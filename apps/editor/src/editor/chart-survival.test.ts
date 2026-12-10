import { describe, expect, it } from 'vitest'

import { chartSvg, createChart, drawChart, type ChartData } from './chart-model'
import { kaplanMeier, logRank, medianSurvival, subjectsOf, survivalCurves, survivalNote, type Subject } from './chart-survival'
import reference from './stats-fixtures/survival-reference.json'

type RefSet = { name: string; groups: number[][][]; curves: { steps: { time: number; survival: number; lower: number | null; upper: number | null }[]; median: number | null }[]; logRank: { chi2: number; df: number; p: number } }

const subjects = (pairs: number[][]): Subject[] => pairs.map(([time = 0, died = 0]) => ({ time, died: died === 1 }))

describe('Kaplan–Meier against lifelines (scripts/stats-reference/make_survival_reference.py)', () => {
  for (const set of (reference as { sets: RefSet[] }).sets) {
    it(`matches the estimate, band, median and log-rank test: ${set.name}`, () => {
      set.groups.forEach((pairs, g) => {
        const steps = kaplanMeier(subjects(pairs))
        const ref = set.curves[g]!
        expect(steps.map((s) => s.time)).toEqual(ref.steps.map((s) => s.time))
        steps.forEach((s, i) => {
          const r = ref.steps[i]!
          expect(s.survival).toBeCloseTo(r.survival, 10)
          // lifelines leaves the band undefined where the estimate is 1 (before any death) or 0; the app draws it as the estimate there.
          if (r.lower !== null && s.survival > 0 && s.survival < 1) expect(s.lower).toBeCloseTo(r.lower, 8)
          if (r.upper !== null && s.survival > 0 && s.survival < 1) expect(s.upper).toBeCloseTo(r.upper, 8)
        })
        // The mice's untreated curve sits at exactly 50% from day 21 to 27: lifelines takes the start, the app the middle (as R does).
        if (set.name === 'mice' && g === 0) expect(medianSurvival(steps)).toBe(24)
        else expect(medianSurvival(steps)).toBe(ref.median)
      })
      const test = logRank(set.groups.map(subjects))!
      expect(test.df).toBe(set.logRank.df)
      expect(test.chi2).toBeCloseTo(set.logRank.chi2, 8)
      expect(Math.abs(test.p - set.logRank.p)).toBeLessThan(1e-9 + 1e-6 * set.logRank.p)
    })
  }
})

const survival = (patch: Partial<ChartData> = {}): ChartData => ({ ...createChart('survival', 'none', { width: 360, height: 260 }, ''), ...patch })

describe('survival charts', () => {
  it('reads the survival table: time first, then 1 (died) or 0 (censored) in the subject’s group, other cells left out', () => {
    const chart = survival({
      groups: [
        { name: 'Days', values: [3, 5, 7, -1, null, 9] },
        { name: 'A', values: [1, 0, null, 1, 1, 2] },
        { name: 'B', values: [null, null, 1, null, null, 0] },
      ],
    })
    expect(subjectsOf(chart)).toEqual([
      [{ time: 3, died: true }, { time: 5, died: false }],
      // Day 9: A's 2 is no code, B's 0 is a censored subject.
      [{ time: 7, died: true }, { time: 9, died: false }],
    ])
  })

  it('draws a staircase per group with censor ticks, and a band and at-risk table when asked', () => {
    const plain = drawChart(survival())
    expect(plain.polylines).toHaveLength(2)
    // The starting data censors one untreated mouse and four treated ones (three on day 60, one tick).
    const ticks = plain.lines.filter((l) => l.x1 === l.x2 && l.color !== '#000000')
    expect(ticks).toHaveLength(1 + 3)
    // Each staircase only ever goes right or down.
    for (const p of plain.polylines) for (let i = 1; i < p.points.length; i++) expect(p.points[i]!.x >= p.points[i - 1]!.x && p.points[i]!.y >= p.points[i - 1]!.y).toBe(true)
    const full = drawChart(survival({ survival: { band: true, censorTicks: true, atRisk: true, percent: true, logRank: true } }))
    expect(full.rects.length).toBeGreaterThan(6)
    expect(full.texts.some((t) => t.text === 'Number at risk')).toBe(true)
    // At time 0 every subject is at risk.
    expect(full.texts.filter((t) => t.text === '10' && t.role.kind === 'tick').length).toBeGreaterThanOrEqual(2)
    expect(chartSvg(survival({ survival: { band: true, censorTicks: true, atRisk: true, percent: false, logRank: true } })).join('')).not.toContain('NaN')
  })

  it('writes the medians and the log-rank test in the note, and says when a median is undefined', () => {
    const chart = survival()
    const note = survivalNote(chart)
    expect(note).toContain('Median survival: Untreated 24, Treated 52.')
    expect(note).toMatch(/Log-rank \(Mantel–Cox\) test, χ²\(1\) = 9\.93, p = 0\.002\./)
    const alive = survival({ groups: [{ name: 'Days', values: [10, 20, 30] }, { name: 'A', values: [1, 0, 0] }] })
    expect(survivalNote(alive)).toBe('Median survival: A undefined.')
    expect(drawChart({ ...chart, testNote: false }).texts.some((t) => t.text.startsWith('Median'))).toBe(false)
  })

  it('copes with empty and odd data without breaking the drawing', () => {
    for (const groups of [[], [{ name: 'Days', values: [] }], [{ name: 'Days', values: [5] }, { name: 'A', values: [0] }], [{ name: 'Days', values: [0, 0] }, { name: 'A', values: [1, 1] }]]) {
      const chart = survival({ groups })
      expect(() => drawChart(chart)).not.toThrow()
      expect(chartSvg(chart).join('')).not.toContain('NaN')
    }
    // Everyone dying at once takes the curve straight to 0, with a 0 to 0 band.
    const steps = survivalCurves(survival({ groups: [{ name: 'Days', values: [4, 4] }, { name: 'A', values: [1, 1] }] }))[0]!.steps
    expect(steps).toEqual([{ time: 4, atRisk: 2, deaths: 2, censored: 0, survival: 0, lower: 0, upper: 0 }])
    expect(logRank([subjects([[1, 0]]), subjects([[2, 0]])])).toBeUndefined()
  })

  it('says how many rows were left out because their time is missing or below 0', () => {
    const groups = (times: (number | null)[]): ChartData['groups'] => [{ name: 'Days', values: times }, { name: 'A', values: times.map(() => 1) }, { name: 'B', values: times.map(() => 0) }]
    const none = survival({ groups: groups([5, 10, 20]) })
    expect(survivalNote(none)).not.toContain('left out')
    const one = survival({ groups: groups([5, -2, 20]) })
    expect(survivalNote(one)).toContain('1 row left out: time missing or below 0.')
    // A row counts once however many groups it is in; a blank time counts too; a row with no codes at all does not.
    const several = survival({ groups: [{ name: 'Days', values: [5, -2, null, 7, null] }, { name: 'A', values: [1, 1, 1, 0, null] }, { name: 'B', values: [0, 1, 0, 1, null] }] })
    expect(survivalNote(several)).toContain('2 rows left out: time missing or below 0.')
    expect(drawChart(one).texts.some((t) => t.text.includes('1 row left out'))).toBe(true)
  })
})
