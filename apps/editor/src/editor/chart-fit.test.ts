import { describe, expect, it } from 'vitest'

import { fitFailure, fitNote, linearFit, logisticDoubts, logisticFit } from './chart-fit'

describe('linear fit', () => {
  it('finds the line through the points, with R² and its note', () => {
    // Worked by hand: x̄ = 1.5, ȳ = 3.75, Sxy = 9.5, Sxx = 5, so the slope is 1.9 and the intercept 3.75 − 1.9 · 1.5 = 0.9.
    const fit = linearFit([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 4 }, { x: 3, y: 7 }])!
    expect(fit.slope).toBeCloseTo(1.9, 12)
    expect(fit.intercept).toBeCloseTo(0.9, 12)
    // The residuals are 0.1, 0.2, −0.7 and 0.4, so SSE = 0.7; Syy = 18.75.
    expect(fit.r2).toBeCloseTo(1 - 0.7 / 18.75, 12)
    expect(fit.predict(10)).toBeCloseTo(19.9, 12)
    expect(fitNote('Control', fit)).toMatch(/^Control: y = 1\.9x \+ 0\.9, R² = 0\.963, p = 0\.0\d+, n = 4$/)
  })

  it('has a confidence band that is narrowest at the mean x and widens away from it', () => {
    const fit = linearFit([1, 2, 3, 4, 5, 6].map((x, i) => ({ x, y: x + [0.3, -0.2, 0.1, -0.4, 0.2, 0.1][i]! })))!
    const at = (x: number) => fit.band(x)!
    expect(at(3.5)).toBeLessThan(at(1))
    expect(at(1)).toBeCloseTo(at(6), 10)
    expect(at(10)).toBeGreaterThan(at(6))
  })

  it('makes no fit from too few points or one x value, and no band from two points', () => {
    expect(linearFit([{ x: 1, y: 2 }])).toBeUndefined()
    expect(linearFit([{ x: 1, y: 2 }, { x: 1, y: 3 }])).toBeUndefined()
    expect(linearFit([{ x: 1, y: 2 }, { x: 2, y: 3 }])?.band(1)).toBeUndefined()
  })
})

describe('4-parameter logistic fit', () => {
  const curve = (x: number) => 10 + 80 / (1 + 10 ** ((Math.log10(2) - Math.log10(x)) * 1.5))
  const doses = [0.1, 0.3, 1, 3, 10, 30]

  it('recovers the curve that made the points, rising or falling', () => {
    const rising = logisticFit(doses.map((x) => ({ x, y: curve(x) })))!
    expect(rising.ec50).toBeCloseTo(2, 6)
    expect(rising.hill).toBeCloseTo(1.5, 6)
    expect(rising.bottom).toBeCloseTo(10, 6)
    expect(rising.top).toBeCloseTo(90, 6)
    const falling = logisticFit(doses.map((x) => ({ x, y: 100 - curve(x) })))!
    expect(falling.ec50).toBeCloseTo(2, 6)
    expect(falling.hill).toBeCloseTo(-1.5, 6)
    expect(fitNote('Drug', falling)).toMatch(/^Drug: IC50 = 2, Hill slope = −1\.5, bottom = 10, top = 90, R² = 1, n = 6$/)
  })

  it('leaves out doses at or below 0 and needs 4 usable points', () => {
    const fit = logisticFit([{ x: 0, y: 5 }, { x: -1, y: 5 }, ...doses.map((x) => ({ x, y: curve(x) }))])!
    expect(fit.dropped).toBe(2)
    expect(fit.n).toBe(6)
    expect(logisticFit([0, 1, 2, 3].map((x) => ({ x, y: x })))).toBeUndefined()
  })
})

describe('fit notes that must not claim what the numbers cannot show (BIO-276)', () => {
  it('leaves R² and p out of a flat line, and says why', () => {
    const flat = linearFit([1, 2, 3, 4, 5, 6, 7].map((x) => ({ x, y: 5 })))!
    expect(flat.r2).toBeUndefined()
    expect(flat.p).toBeUndefined()
    expect(fitNote('Control', flat)).toBe('Control: y = 0x + 5, n = 7 (R² and p undefined: y does not vary)')
  })

  it('leaves R² and p out of a line through only 2 points', () => {
    const two = linearFit([{ x: 0, y: 1 }, { x: 1, y: 3 }])!
    expect(fitNote('A', two)).toBe('A: y = 2x + 1, n = 2 (R² and p undefined: needs more than 2 points)')
    // Three points are enough.
    expect(fitNote('A', linearFit([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 4 }])!)).toBe('A: y = 1.5x + 1.17, R² = 0.964, p = 0.121, n = 3')
  })

  it('names what is wrong when no fit can be made', () => {
    expect(fitFailure('linear', [{ x: 1, y: 1 }])).toMatch(/not enough points/)
    expect(fitFailure('linear', [1, 2, 3].map((y) => ({ x: 2, y })))).toBe('all x values are equal')
    expect(fitFailure('logistic4', [1, 2, 3, 4].map((x) => ({ x, y: 7 })))).toBe('y does not vary')
    expect(fitFailure('logistic4', [0, -1, 1, 2].map((x, i) => ({ x, y: i })))).toMatch(/not enough points/)
  })

  it('marks a dose-response result not reliable when the data are not a curve, and not otherwise', () => {
    const doses = [0.1, 0.3, 1, 3, 10, 30, 100]
    const noise = logisticFit(doses.map((x, i) => ({ x, y: [50, 12, 80, 33, 90, 5, 60][i]! })))!
    expect(logisticDoubts(noise).length).toBeGreaterThan(0)
    expect(fitNote('Control', noise)).toMatch(/\(not reliable: .+\)$/)
    const curve = (x: number) => 10 + 80 / (1 + 10 ** ((Math.log10(2) - Math.log10(x)) * 1.5))
    const good = logisticFit(doses.map((x) => ({ x, y: curve(x) })))!
    expect(logisticDoubts(good)).toEqual([])
    expect(fitNote('Control', good)).not.toContain('not reliable')
  })

  it('flags an EC50 outside the doses and a poor R² on their own', () => {
    const doses = [1, 2, 3, 4, 5, 6]
    const base = logisticFit(doses.map((x) => ({ x, y: 10 + 80 / (1 + 10 ** ((Math.log10(3) - Math.log10(x)) * 2)) })))!
    expect(logisticDoubts(base)).toEqual([])
    expect(logisticDoubts({ ...base, ec50: 50 })).toEqual(['EC50 outside the doses'])
    expect(logisticDoubts({ ...base, r2: 0.3 })).toEqual(['poor fit'])
    expect(logisticDoubts({ ...base, bottom: -9000 })).toEqual(['top or bottom far outside the data'])
  })
})
