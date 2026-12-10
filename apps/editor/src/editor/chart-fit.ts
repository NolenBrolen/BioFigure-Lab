/**
 * 4-parameter logistic ("log(agonist) vs. response, variable slope"), fitted by Levenberg-Marquardt as scipy's curve_fit does.
 * Bands: linear t(n − 2) · s · √(1/n + (x − x̄)² / Sxx); logistic by the delta method, t(n − 4) · √(g · Cov · g).
 */
import { jStat } from 'jstat'

import { formatP, pearson } from './chart-stats'

export type FitKind = 'none' | 'linear' | 'logistic4'

export type FitPoint = { x: number; y: number }

type FitBase = {
  n: number
  predict: (x: number) => number
  band: (x: number) => number | undefined
}
export type LinearFit = FitBase & {
  kind: 'linear'
  slope: number
  intercept: number
  r2: number | undefined
  p: number | undefined
  noStats?: 'flat' | 'few'
}
export type LogisticFit = FitBase & {
  kind: 'logistic4'
  r2: number
  bottom: number
  top: number
  logEc50: number
  ec50: number
  hill: number
  se?: [number, number, number, number]
  dropped: number
  doses: [number, number]
  responses: [number, number]
}
export type Fit = LinearFit | LogisticFit

const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const t95 = (df: number) => jStat.studentt.inv(0.975, df)

export function linearFit(points: readonly FitPoint[]): LinearFit | undefined {
  const n = points.length
  if (n < 2) return undefined
  const mx = sum(points.map((p) => p.x)) / n
  const my = sum(points.map((p) => p.y)) / n
  const sxx = sum(points.map((p) => (p.x - mx) ** 2))
  if (!(sxx > 0)) return undefined
  const sxy = sum(points.map((p) => (p.x - mx) * (p.y - my)))
  const syy = sum(points.map((p) => (p.y - my) ** 2))
  const slope = sxy / sxx
  const intercept = my - slope * mx
  const predict = (x: number) => intercept + slope * x
  const sse = sum(points.map((p) => (p.y - predict(p.x)) ** 2))
  const df = n - 2
  const s = df > 0 ? Math.sqrt(sse / df) : 0
  const t = df > 0 ? t95(df) : 0
  const noStats = !(syy > 0) ? 'flat' : n <= 2 ? 'few' : undefined
  const r = noStats ? undefined : pearson(points.map((p) => p.x), points.map((p) => p.y))
  return {
    kind: 'linear',
    n,
    slope,
    intercept,
    predict,
    band: (x) => (df > 0 ? t * s * Math.sqrt(1 / n + (x - mx) ** 2 / sxx) : undefined),
    r2: noStats ? undefined : 1 - sse / syy,
    p: noStats ? undefined : r?.p,
    ...(noStats ? { noStats } : {}),
  }
}

type Params = [bottom: number, top: number, logEc50: number, hill: number]
const LN10 = Math.LN10

function share(p: Params, X: number): number {
  const e = (p[2] - X) * p[3]
  if (Number.isNaN(e)) return Number.NaN
  if (e > 0) {
    const back = 10 ** -e
    return back / (1 + back)
  }
  return 1 / (1 + 10 ** e)
}

const logistic = (p: Params, X: number) => p[0] + (p[1] - p[0]) * share(p, X)

function gradient(p: Params, X: number): Params {
  const s = share(p, X)
  const spread = s * (1 - s)
  const along = spread === 0 ? 0 : -(p[1] - p[0]) * LN10 * spread
  return [1 - s, s, along === 0 ? 0 : along * p[3], along === 0 ? 0 : along * (p[2] - X)]
}

const cell = (m: readonly (readonly number[])[], i: number, j: number) => m[i]?.[j] ?? 0
const entry = (v: readonly number[], i: number) => v[i] ?? 0

function solve(a: readonly (readonly number[])[], b: readonly number[]): number[] | undefined {
  const n = b.length
  const m = a.map((row, i) => [...row, entry(b, i)])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(cell(m, r, c)) > Math.abs(cell(m, pivot, c))) pivot = r
    if (!(Math.abs(cell(m, pivot, c)) > 1e-300)) return undefined
    const top = m[pivot] ?? []
    m[pivot] = m[c] ?? []
    m[c] = top
    for (let r = 0; r < n; r++) {
      const row = m[r]
      if (r === c || !row) continue
      const f = cell(m, r, c) / cell(m, c, c)
      for (let k = c; k <= n; k++) row[k] = entry(row, k) - f * entry(top, k)
    }
  }
  return m.map((row, i) => entry(row, n) / entry(row, i))
}

function inverse(a: readonly (readonly number[])[]): number[][] | undefined {
  const cols: number[][] = []
  for (let j = 0; j < a.length; j++) {
    const col = solve(a, a.map((_, i) => (i === j ? 1 : 0)))
    if (!col) return undefined
    cols.push(col)
  }
  return a.map((_, i) => cols.map((col) => entry(col, i)))
}

function normalEquations(p: Params, pts: readonly FitPoint[]): { jtj: number[][]; jtr: number[] } {
  const rows = pts.map((pt) => ({ g: gradient(p, pt.x), r: pt.y - logistic(p, pt.x) }))
  const jtr = [0, 1, 2, 3].map((i) => rows.reduce((a, { g, r }) => a + entry(g, i) * r, 0))
  const jtj = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => rows.reduce((a, { g }) => a + entry(g, i) * entry(g, j), 0)))
  return { jtj, jtr }
}

const sseOf = (p: Params, pts: readonly FitPoint[]) => pts.reduce((a, pt) => a + (pt.y - logistic(p, pt.x)) ** 2, 0)

function levenbergMarquardt(start: Params, pts: readonly FitPoint[]): { p: Params; sse: number } {
  let p = start
  let sse = sseOf(p, pts)
  let lambda = 1e-3
  for (let iter = 0; iter < 500 && Number.isFinite(sse); iter++) {
    const { jtj, jtr } = normalEquations(p, pts)
    let improved = false
    while (lambda < 1e16) {
      const damped = jtj.map((row, i) => row.map((v, j) => (i === j ? v * (1 + lambda) + 1e-300 : v)))
      const step = solve(damped, jtr)
      if (step) {
        const next: Params = [p[0] + entry(step, 0), p[1] + entry(step, 1), p[2] + entry(step, 2), p[3] + entry(step, 3)]
        const nextSse = sseOf(next, pts)
        if (Number.isFinite(nextSse) && nextSse <= sse) {
          const change = sse - nextSse
          p = next
          lambda = Math.max(lambda / 10, 1e-12)
          improved = true
          if (change <= 1e-15 * Math.max(sse, 1e-300) || step.every((d, i) => Math.abs(d) <= 1e-12 * (Math.abs(entry(p, i)) + 1e-12))) return { p, sse: nextSse }
          sse = nextSse
          break
        }
      }
      lambda *= 10
    }
    if (!improved) break
  }
  return { p, sse }
}

export function logisticFit(points: readonly FitPoint[]): LogisticFit | undefined {
  const pts = points.filter((pt) => pt.x > 0).map((pt) => ({ x: Math.log10(pt.x), y: pt.y }))
  const dropped = points.length - pts.length
  const n = pts.length
  if (n < 4 || new Set(pts.map((pt) => pt.x)).size < 2) return undefined
  const ys = pts.map((pt) => pt.y)
  const lo = Math.min(...ys)
  const hi = Math.max(...ys)
  if (!(hi > lo)) return undefined
  const rising = (linearFit(pts)?.slope ?? 1) >= 0 ? 1 : -1
  const xs = pts.map((pt) => pt.x)
  const middle = pts.reduce((best, pt) => (Math.abs(pt.y - (lo + hi) / 2) < Math.abs(best.y - (lo + hi) / 2) ? pt : best)).x
  const center = (Math.min(...xs) + Math.max(...xs)) / 2
  let best: { p: Params; sse: number } | undefined
  for (const l of [middle, center])
    for (const h of [1, 0.5, 2, 4]) {
      const run = levenbergMarquardt([lo, hi, l, rising * h], pts)
      if (run.p.every(Number.isFinite) && (!best || run.sse < best.sse)) best = run
    }
  if (!best) return undefined
  const p = best.p
  const sse = best.sse
  const my = ys.reduce((a, b) => a + b, 0) / n
  const sst = ys.reduce((a, y) => a + (y - my) ** 2, 0)
  const df = n - 4
  const cov = df > 0 ? inverse(normalEquations(p, pts).jtj)?.map((row) => row.map((v) => (v * sse) / df)) : undefined
  const t = df > 0 ? t95(df) : 0
  const band = (x: number) => {
    if (!cov) return undefined
    const g = gradient(p, Math.log10(x))
    const variance = g.reduce((a, gi, i) => a + gi * g.reduce((b, gj, j) => b + cell(cov, i, j) * gj, 0), 0)
    return t * Math.sqrt(Math.max(variance, 0))
  }
  const sd = (i: number) => Math.sqrt(Math.max(cov ? cell(cov, i, i) : 0, 0))
  const se: [number, number, number, number] | undefined = cov ? [sd(0), sd(1), sd(2), sd(3)] : undefined
  return {
    kind: 'logistic4',
    n,
    bottom: p[0],
    top: p[1],
    logEc50: p[2],
    ec50: 10 ** p[2],
    hill: p[3],
    ...(se ? { se } : {}),
    dropped,
    doses: [10 ** Math.min(...xs), 10 ** Math.max(...xs)],
    responses: [lo, hi],
    predict: (x) => logistic(p, Math.log10(x)),
    band,
    r2: sst > 0 ? 1 - sse / sst : 1,
  }
}

const fmt = (value: number) => `${value < 0 ? '−' : ''}${String(Number(Math.abs(value).toPrecision(3)))}`

const LOW_R2 = 0.7

export function logisticDoubts(fit: LogisticFit): string[] {
  const [lo, hi] = fit.responses
  const spread = hi - lo
  const far = (v: number) => !Number.isFinite(v) || v < lo - spread || v > hi + spread
  const doubts: string[] = []
  if (far(fit.top) || far(fit.bottom)) doubts.push('top or bottom far outside the data')
  if (!(fit.ec50 >= fit.doses[0] && fit.ec50 <= fit.doses[1])) doubts.push('EC50 outside the doses')
  if (!(fit.r2 >= LOW_R2)) doubts.push('poor fit')
  return doubts
}

export function fitNote(name: string, fit: Fit): string {
  const label = name.trim() ? `${name.trim()}: ` : ''
  if (fit.kind === 'logistic4') {
    const left = fit.dropped ? ` (${fit.dropped} at dose ≤ 0 left out)` : ''
    const doubts = logisticDoubts(fit)
    const doubt = doubts.length ? ` (not reliable: ${doubts.join(', ')})` : ''
    return `${label}${fit.hill < 0 ? 'IC50' : 'EC50'} = ${fmt(fit.ec50)}, Hill slope = ${fmt(fit.hill)}, bottom = ${fmt(fit.bottom)}, top = ${fmt(fit.top)}, R² = ${fmt(fit.r2)}, n = ${fit.n}${left}${doubt}`
  }
  const sign = fit.intercept < 0 ? '−' : '+'
  const line = `${label}y = ${fmt(fit.slope)}x ${sign} ${fmt(Math.abs(fit.intercept))}`
  if (fit.r2 === undefined || fit.p === undefined) return `${line}, n = ${fit.n} (R² and p undefined: ${fit.noStats === 'flat' ? 'y does not vary' : 'needs more than 2 points'})`
  return `${line}, R² = ${fmt(fit.r2)}, ${formatP(fit.p)}, n = ${fit.n}`
}

export function fitPoints(kind: FitKind, points: readonly FitPoint[]): Fit | undefined {
  if (kind === 'linear') return linearFit(points)
  if (kind === 'logistic4') return logisticFit(points)
  return undefined
}

export function fitFailure(kind: FitKind, points: readonly FitPoint[]): string {
  const used = kind === 'logistic4' ? points.filter((pt) => pt.x > 0) : points
  if (used.length < (kind === 'logistic4' ? 4 : 2)) return kind === 'logistic4' ? 'not enough points for the fit (4 with a dose above 0 are needed)' : 'not enough points for the fit (2 are needed)'
  if (new Set(used.map((pt) => pt.x)).size < 2) return 'all x values are equal'
  if (new Set(used.map((pt) => pt.y)).size < 2) return 'y does not vary'
  return 'the fit could not be made'
}
