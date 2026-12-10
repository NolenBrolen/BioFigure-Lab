/**
 * The XY fits against scipy (BIO-228, BIO-227): fits.json is written by
 * scripts/stats-reference/make_fits.py (linregress for straight lines,
 * curve_fit with Levenberg-Marquardt for the 4-parameter logistic), with the
 * 95% confidence band at a few doses.
 */
import { describe, expect, it } from 'vitest'

import { linearFit, logisticFit } from './chart-fit'
import reference from './stats-fixtures/fits.json'

type Case = (typeof reference.cases)[number]
const near = (actual: number | undefined, expected: number, rel = 1e-6) => expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThanOrEqual(rel * Math.max(Math.abs(expected), 1e-12))
const pointsOf = (c: Case) => c.x.map((x, i) => ({ x, y: c.y[i]! }))

describe('XY fits match scipy', () => {
  for (const c of reference.cases.filter((c) => c.kind === 'linear')) {
    it(`linear: ${c.name}`, () => {
      const fit = linearFit(pointsOf(c))!
      near(fit.slope, c.slope!, 1e-10)
      near(fit.intercept, c.intercept!, 1e-10)
      near(fit.r2, c.r2, 1e-10)
      // jStat's t distribution is good to about 1e-8, so p is checked to an absolute 1e-7.
      expect(Math.abs(fit.p! - c.p!)).toBeLessThan(1e-7)
      // The band's t quantile comes from jStat, good to about 1e-8.
      c.at.forEach((x, i) => near(fit.band(x), c.band[i]!, 1e-7))
    })
  }
  for (const c of reference.cases.filter((c) => c.kind === 'logistic4')) {
    it(`4-parameter logistic: ${c.name}`, () => {
      const fit = logisticFit(pointsOf(c))!
      near(fit.bottom, c.bottom!)
      near(fit.top, c.top!)
      near(fit.logEc50, c.logEc50!)
      near(fit.ec50, c.ec50!)
      near(fit.hill, c.hill!)
      near(fit.r2, c.r2, 1e-8)
      c.se!.forEach((se, i) => near(fit.se?.[i], se, 1e-4))
      c.at.forEach((x, i) => near(fit.band(x), c.band[i]!, 1e-4))
    })
  }
})
