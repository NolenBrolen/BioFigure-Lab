/*
 * The rank tests use the exact distribution for small groups without ties and the normal approximation otherwise, as R does. jStat gives the probability tables (F, studentized range, t, chi-square, normal); Dunnett's test is worked out by integration.
 */
import { tFor } from '@biofigure-lab/i18n'
import { jStat } from 'jstat'

const tc = tFor('canvas')

export type StatTest =
  | 'none'
  | 'ttest'
  | 'anova'
  | 'mannwhitney'
  | 'paired'
  | 'control'
  | 'kruskal'
  | 'wilcoxon'
  | 'rmanova'
  | 'welchanova'
  | 'friedman'
  | 'pearson'
  | 'spearman'
  | 'regression'
  | 'onesample'
  | 'onesamplewilcoxon'
  | 'trend'
  | 'shapiro'
  | 'brownforsythe'
  | 'twoway'

export type Correction = 'bonferroni' | 'holm' | 'sidak' | 'holmsidak' | 'bh'

export const STAT_TESTS: { id: StatTest; name: string; hint: string }[] = [
  { id: 'none', get name() { return tc('statTests.none.name') }, get hint() { return tc('statTests.none.hint') } },
  { id: 'ttest', get name() { return tc('statTests.ttest.name') }, get hint() { return tc('statTests.ttest.hint') } },
  { id: 'anova', get name() { return tc('statTests.anova.name') }, get hint() { return tc('statTests.anova.hint') } },
  { id: 'mannwhitney', get name() { return tc('statTests.mannwhitney.name') }, get hint() { return tc('statTests.mannwhitney.hint') } },
  { id: 'paired', get name() { return tc('statTests.paired.name') }, get hint() { return tc('statTests.paired.hint') } },
  { id: 'control', get name() { return tc('statTests.control.name') }, get hint() { return tc('statTests.control.hint') } },
  { id: 'kruskal', get name() { return tc('statTests.kruskal.name') }, get hint() { return tc('statTests.kruskal.hint') } },
  { id: 'wilcoxon', get name() { return tc('statTests.wilcoxon.name') }, get hint() { return tc('statTests.wilcoxon.hint') } },
  { id: 'rmanova', get name() { return tc('statTests.rmanova.name') }, get hint() { return tc('statTests.rmanova.hint') } },
  { id: 'welchanova', get name() { return tc('statTests.welchanova.name') }, get hint() { return tc('statTests.welchanova.hint') } },
  { id: 'friedman', get name() { return tc('statTests.friedman.name') }, get hint() { return tc('statTests.friedman.hint') } },
  { id: 'pearson', get name() { return tc('statTests.pearson.name') }, get hint() { return tc('statTests.pearson.hint') } },
  { id: 'spearman', get name() { return tc('statTests.spearman.name') }, get hint() { return tc('statTests.spearman.hint') } },
  { id: 'regression', get name() { return tc('statTests.regression.name') }, get hint() { return tc('statTests.regression.hint') } },
  { id: 'onesample', get name() { return tc('statTests.onesample.name') }, get hint() { return tc('statTests.onesample.hint') } },
  { id: 'onesamplewilcoxon', get name() { return tc('statTests.onesamplewilcoxon.name') }, get hint() { return tc('statTests.onesamplewilcoxon.hint') } },
  { id: 'trend', get name() { return tc('statTests.trend.name') }, get hint() { return tc('statTests.trend.hint') } },
  { id: 'shapiro', get name() { return tc('statTests.shapiro.name') }, get hint() { return tc('statTests.shapiro.hint') } },
  { id: 'brownforsythe', get name() { return tc('statTests.brownforsythe.name') }, get hint() { return tc('statTests.brownforsythe.hint') } },
  { id: 'twoway', get name() { return tc('statTests.twoway.name') }, get hint() { return tc('statTests.twoway.hint') } },
]

export const CORRECTIONS: { id: Correction; name: string }[] = [
  { id: 'bonferroni', get name() { return tc('corrections.bonferroni') } },
  { id: 'holm', get name() { return tc('corrections.holm') } },
  { id: 'holmsidak', get name() { return tc('corrections.holmsidak') } },
  { id: 'sidak', get name() { return tc('corrections.sidak') } },
  { id: 'bh', get name() { return tc('corrections.bh') } },
]

export const defaultCorrection = (test: StatTest): Correction => (test === 'kruskal' || test === 'friedman' ? 'bonferroni' : 'holmsidak')

export const PAIRED_TESTS: ReadonlySet<StatTest> = new Set(['paired', 'wilcoxon', 'rmanova', 'friedman'])
export const CORRECTED_TESTS: ReadonlySet<StatTest> = new Set(['ttest', 'paired', 'mannwhitney', 'wilcoxon', 'kruskal', 'friedman', 'onesample', 'onesamplewilcoxon'])
export const VALUE_TESTS: ReadonlySet<StatTest> = new Set(['onesample', 'onesamplewilcoxon'])

export type Comparison = { a: number; b: number; p: number }
export type TestResult = { comparisons: Comparison[]; note: string }
export type TestOptions = {
  welch?: boolean
  correction?: Correction
  value?: number
  effectSize?: boolean
  names?: string[]
}

const numbers = (values: (number | null)[]) => values.filter((v): v is number => v !== null && Number.isFinite(v))
const isNumber = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v)
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
const meanOf = (v: number[]) => sum(v) / v.length
const varianceOf = (v: number[]) => {
  const m = meanOf(v)
  return sum(v.map((x) => (x - m) ** 2)) / (v.length - 1)
}
const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2
}
const normalCdf = (z: number) => jStat.normal.cdf(z, 0, 1)
const twoSidedZ = (z: number) => 2 * (1 - normalCdf(Math.abs(z)))
const twoSidedT = (t: number, df: number) => 2 * (1 - jStat.studentt.cdf(Math.abs(t), df))
const clampP = (p: number) => Math.min(Math.max(p, 0), 1)

export const formatP = (p: number) => (p < 0.0001 ? 'p < 0.0001' : `p = ${p < 0.001 ? p.toFixed(4) : p.toFixed(3)}`)

export const stars = (p: number) => (p < 0.0001 ? '****' : p < 0.001 ? '***' : p < 0.01 ? '**' : p < 0.05 ? '*' : 'ns')

const fmt = (value: number) => String(Number(value.toPrecision(3)))

export function adjust(ps: number[], method: Correction): number[] {
  const m = ps.length
  if (m <= 1) return ps.map(clampP)
  if (method === 'bonferroni') return ps.map((p) => clampP(p * m))
  if (method === 'sidak') return ps.map((p) => clampP(1 - (1 - p) ** m))
  const order = ps.map((p, i) => ({ p, i })).sort((x, y) => x.p - y.p)
  const out = new Array<number>(m).fill(1)
  if (method === 'bh') {
    let running = 1
    for (let r = m - 1; r >= 0; r--) {
      const item = order[r]
      if (!item) continue
      running = Math.min(running, (item.p * m) / (r + 1))
      out[item.i] = clampP(running)
    }
    return out
  }
  let running = 0
  order.forEach((item, r) => {
    const left = m - r
    const p = method === 'holm' ? item.p * left : 1 - (1 - item.p) ** left
    running = Math.max(running, p)
    out[item.i] = clampP(running)
  })
  return out
}

const CORRECTION_NOTE_NAMES: Record<Correction, string> = { bonferroni: 'Bonferroni', holm: 'Holm', holmsidak: 'Holm-Šidák', sidak: 'Šidák', bh: 'Benjamini-Hochberg (FDR)' }
const correctionName = (method: Correction) => CORRECTION_NOTE_NAMES[method] ?? method

export function rank(values: number[]): { ranks: number[]; ties: number[] } {
  const order = values.map((value, i) => ({ value, i })).sort((x, y) => x.value - y.value)
  const ranks = new Array<number>(values.length).fill(0)
  const ties: number[] = []
  for (let start = 0; start < order.length; ) {
    let end = start
    while (end + 1 < order.length && order[end + 1]?.value === order[start]?.value) end++
    const shared = (start + end) / 2 + 1
    for (let k = start; k <= end; k++) ranks[order[k]?.i ?? 0] = shared
    if (end > start) ties.push(end - start + 1)
    start = end + 1
  }
  return { ranks, ties }
}

const tieSum = (ties: number[]) => sum(ties.map((t) => t ** 3 - t))

function exactP(counts: number[], observed: number): number {
  const total = sum(counts)
  let below = 0
  let above = 0
  counts.forEach((count, s) => {
    if (s <= observed + 1e-9) below += count
    if (s >= observed - 1e-9) above += count
  })
  return clampP((2 * Math.min(below, above)) / total)
}

export function tTest(a: number[], b: number[], welch = true): number | undefined {
  if (a.length < 2 || b.length < 2) return undefined
  const diff = meanOf(a) - meanOf(b)
  if (welch) {
    const va = varianceOf(a) / a.length
    const vb = varianceOf(b) / b.length
    if (va + vb === 0) return diff === 0 ? 1 : 0
    const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1))
    return twoSidedT(diff / Math.sqrt(va + vb), df)
  }
  const df = a.length + b.length - 2
  const pooled = ((a.length - 1) * varianceOf(a) + (b.length - 1) * varianceOf(b)) / df
  const se = Math.sqrt(pooled * (1 / a.length + 1 / b.length))
  if (se === 0) return diff === 0 ? 1 : 0
  return twoSidedT(diff / se, df)
}

export const welch = (a: number[], b: number[]) => tTest(a, b, true)

export function oneSampleT(values: number[], mu = 0): number | undefined {
  const n = values.length
  if (n < 2) return undefined
  const se = Math.sqrt(varianceOf(values) / n)
  const m = meanOf(values) - mu
  if (se === 0) return m === 0 ? 1 : 0
  return twoSidedT(m / se, n - 1)
}

export const pairedT = (differences: number[]) => oneSampleT(differences, 0)

function mannWhitneyCounts(m: number, n: number): number[] {
  let previous: number[][] = Array.from({ length: n + 1 }, () => [1])
  for (let i = 1; i <= m; i++) {
    const row: number[][] = [[1]]
    for (let j = 1; j <= n; j++) {
      const counts = new Array<number>(i * j + 1).fill(0)
      ;(previous[j] ?? []).forEach((c, u) => (counts[u + j] = (counts[u + j] ?? 0) + c))
      ;(row[j - 1] ?? []).forEach((c, u) => (counts[u] = (counts[u] ?? 0) + c))
      row.push(counts)
    }
    previous = row
  }
  return previous[n] ?? [1]
}

/** Mann-Whitney U test (R's wilcox.test for two groups); two-sided p. */
export function mannWhitney(a: number[], b: number[]): number | undefined {
  const m = a.length
  const n = b.length
  if (m === 0 || n === 0) return undefined
  const { ranks, ties } = rank([...a, ...b])
  const u = sum(ranks.slice(0, m)) - (m * (m + 1)) / 2
  if (ties.length === 0 && m < 50 && n < 50) return exactP(mannWhitneyCounts(m, n), u)
  const N = m + n
  const sigma = Math.sqrt(((m * n) / 12) * (N + 1 - tieSum(ties) / (N * (N - 1))))
  if (sigma === 0) return 1
  const centered = u - (m * n) / 2
  return twoSidedZ((centered - Math.sign(centered) * 0.5) / sigma)
}

/** Wilcoxon signed-rank test of values against `mu` (zeros dropped, as R does); on paired differences with mu 0. Two-sided p. */
export function wilcoxonSignedRank(values: number[], mu = 0): number | undefined {
  const d = values.map((x) => x - mu).filter((x) => x !== 0)
  const n = d.length
  if (n === 0) return undefined
  const { ranks, ties } = rank(d.map(Math.abs))
  const v = sum(ranks.map((r, i) => ((d[i] ?? 0) > 0 ? r : 0)))
  if (ties.length === 0 && n < 50) {
    let counts = [1]
    for (let k = 1; k <= n; k++) {
      const next = new Array<number>(counts.length + k).fill(0)
      counts.forEach((c, s) => {
        next[s] = (next[s] ?? 0) + c
        next[s + k] = (next[s + k] ?? 0) + c
      })
      counts = next
    }
    return exactP(counts, v)
  }
  const sigma = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24 - tieSum(ties) / 48)
  if (sigma === 0) return 1
  const centered = v - (n * (n + 1)) / 4
  return twoSidedZ((centered - Math.sign(centered) * 0.5) / sigma)
}

export function cohensD(a: number[], b: number[]): number | undefined {
  if (a.length < 2 || b.length < 2) return undefined
  const pooled = Math.sqrt(((a.length - 1) * varianceOf(a) + (b.length - 1) * varianceOf(b)) / (a.length + b.length - 2))
  return pooled === 0 ? undefined : (meanOf(b) - meanOf(a)) / pooled
}

export function oneWayAnova(groups: number[][]): { f: number; df1: number; df2: number; p: number; mse: number; eta2: number } | undefined {
  const used = groups.filter((g) => g.length > 0)
  const n = sum(used.map((g) => g.length))
  const k = used.length
  if (k < 2 || n - k < 1) return undefined
  const grand = meanOf(used.flat())
  const between = sum(used.map((g) => g.length * (meanOf(g) - grand) ** 2))
  const within = sum(used.map((g) => sum(g.map((x) => (x - meanOf(g)) ** 2))))
  const df1 = k - 1
  const df2 = n - k
  if (used.every(isConstant)) return undefined
  const mse = within / df2
  const f = between / df1 / mse
  const p = 1 - jStat.centralF.cdf(f, df1, df2)
  const eta2 = between / (between + within)
  return [f, p, mse, eta2].every(Number.isFinite) ? { f, df1, df2, p: clampP(p), mse, eta2 } : undefined
}

const isConstant = (g: number[]) => g.every((x) => x === g[0])

function flatGroups(groups: number[][], name: string): TestResult | undefined {
  const used = groups.filter((g) => g.length > 0)
  const n = sum(used.map((g) => g.length))
  if (used.length < 2 || n - used.length < 1 || !used.every(isConstant)) return undefined
  if (used.every((g) => g[0] === used[0]?.[0])) return undefined
  return { comparisons: [], note: `${name}: the values in each group are all the same, so F can't be computed.` }
}

const tukeyTooSmall = (df: number) => !(df >= 2)
const TOO_SMALL = "Too few values in each group for Tukey's test."

function integrate(f: (x: number) => number, from: number, to: number, steps: number): number {
  const h = (to - from) / steps
  let total = f(from) + f(to)
  for (let i = 1; i < steps; i++) total += f(from + i * h) * (i % 2 === 1 ? 4 : 2)
  return (total * h) / 3
}

/**
 * The chance that every one of Dunnett's comparisons stays within ±q, for
 * comparisons whose correlations come from the group sizes (λᵢ = √(nᵢ/(nᵢ+n₀))),
 * with `df` degrees of freedom (Infinity: the normal case). One minus this is
 * the adjusted p value of a comparison with |t| = q. Worked out by
 * integrating over the shared control and the spread estimate.
 */
export function dunnettWithin(q: number, lambdas: number[], df: number): number {
  const inner = (s: number) =>
    integrate(
      (z) => {
        let product = jStat.normal.pdf(z, 0, 1)
        for (const l of lambdas) {
          const c = Math.sqrt(1 - l * l)
          product *= normalCdf((q * s - l * z) / c) - normalCdf((-q * s - l * z) / c)
        }
        return product
      },
      -7,
      7,
      70,
    )
  if (!Number.isFinite(df) || df > 2000) return inner(1)
  const logConstant = (df / 2) * Math.log(df) - (df / 2 - 1) * Math.log(2) - jStat.gammaln(df / 2)
  const density = (s: number) => (s <= 0 ? 0 : Math.exp(logConstant + (df - 1) * Math.log(s) - (df * s * s) / 2))
  return integrate((s) => density(s) * inner(s), 0, 1 + 8 / Math.sqrt(df), 40)
}

const anovaLine = (a: { df1: number; df2: number; f: number; p: number; eta2: number }, effect: boolean, name = 'One-way ANOVA') =>
  `${name}, F(${a.df1}, ${fmt(a.df2)}) = ${fmt(a.f)}, ${formatP(a.p)}${effect ? `, η² = ${fmt(a.eta2)}` : ''}`

function anovaTukey(groups: number[][], effect: boolean): TestResult | undefined {
  const anova = oneWayAnova(groups)
  if (!anova) return flatGroups(groups, 'One-way ANOVA')
  const k = groups.filter((g) => g.length > 0).length
  if (tukeyTooSmall(anova.df2)) return { comparisons: [], note: `${anovaLine(anova, effect)}; ${TOO_SMALL}` }
  const comparisons: Comparison[] = []
  for (let a = 0; a < groups.length; a++)
    for (let b = a + 1; b < groups.length; b++) {
      const ga = groups[a] ?? []
      const gb = groups[b] ?? []
      if (ga.length === 0 || gb.length === 0) continue
      const se = Math.sqrt((anova.mse / 2) * (1 / ga.length + 1 / gb.length))
      const q = se === 0 ? (meanOf(ga) === meanOf(gb) ? 0 : Infinity) : Math.abs(meanOf(ga) - meanOf(gb)) / se
      comparisons.push({ a, b, p: Number.isFinite(q) ? clampP(1 - jStat.tukey.cdf(q, k, anova.df2)) : 0 })
    }
  return { comparisons, note: `${anovaLine(anova, effect)}; Tukey's multiple comparisons.` }
}

function anovaDunnett(groups: number[][], effect: boolean): TestResult | undefined {
  const anova = oneWayAnova(groups)
  const control = groups[0] ?? []
  if (!anova) return control.length === 0 ? undefined : flatGroups(groups, 'One-way ANOVA')
  if (control.length === 0) return undefined
  const others = groups.flatMap((g, i) => (i > 0 && g.length > 0 ? [{ g, i }] : []))
  if (others.length === 0) return undefined
  const lambdas = others.map(({ g }) => Math.sqrt(g.length / (g.length + control.length)))
  const comparisons = others.map(({ g, i }) => {
    const se = Math.sqrt(anova.mse * (1 / g.length + 1 / control.length))
    const t = se === 0 ? (meanOf(g) === meanOf(control) ? 0 : Infinity) : Math.abs(meanOf(g) - meanOf(control)) / se
    return { a: 0, b: i, p: Number.isFinite(t) ? clampP(1 - dunnettWithin(t, lambdas, anova.df2)) : 0 }
  })
  return { comparisons, note: `${anovaLine(anova, effect)}; Dunnett's test against the first group.` }
}

function welchGamesHowell(groups: number[][], effect: boolean): TestResult | undefined {
  const used = groups.flatMap((g, i) => (g.length > 1 ? [{ g, i }] : []))
  const k = used.length
  if (k < 2) return undefined
  const v = used.map(({ g }) => varianceOf(g))
  if (v.some((x) => x === 0 || !Number.isFinite(x))) return undefined
  const w = used.map(({ g }, j) => g.length / (v[j] ?? 1))
  const W = sum(w)
  const means = used.map(({ g }) => meanOf(g))
  const weighted = sum(w.map((wj, j) => wj * (means[j] ?? 0))) / W
  const lambda = sum(used.map(({ g }, j) => (1 - (w[j] ?? 0) / W) ** 2 / (g.length - 1)))
  const f = sum(w.map((wj, j) => wj * ((means[j] ?? 0) - weighted) ** 2)) / (k - 1) / (1 + ((2 * (k - 2)) / (k * k - 1)) * lambda)
  const df2 = (k * k - 1) / (3 * lambda)
  const p = 1 - jStat.centralF.cdf(f, k - 1, df2)
  const comparisons: Comparison[] = []
  let skipped = false
  for (let x = 0; x < k; x++)
    for (let y = x + 1; y < k; y++) {
      const gx = used[x]
      const gy = used[y]
      if (!gx || !gy) continue
      const sx = (v[x] ?? 0) / gx.g.length
      const sy = (v[y] ?? 0) / gy.g.length
      const q = Math.abs((means[x] ?? 0) - (means[y] ?? 0)) / Math.sqrt((sx + sy) / 2)
      const df = (sx + sy) ** 2 / (sx ** 2 / (gx.g.length - 1) + sy ** 2 / (gy.g.length - 1))
      if (tukeyTooSmall(df)) {
        skipped = true
        continue
      }
      comparisons.push({ a: gx.i, b: gy.i, p: clampP(1 - jStat.tukey.cdf(q, k, df)) })
    }
  const eta = oneWayAnova(used.map(({ g }) => g))
  const tail = skipped ? "Games-Howell multiple comparisons; too few values in some groups for Games-Howell's test, those pairs are left out." : 'Games-Howell multiple comparisons.'
  return { comparisons, note: `Welch's ANOVA, F(${k - 1}, ${fmt(df2)}) = ${fmt(f)}, ${formatP(p)}${effect && eta ? `, η² = ${fmt(eta.eta2)}` : ''}; ${tail}` }
}

function completeRows(raw: (number | null)[][]): number[][] {
  const rows = Math.max(0, ...raw.map((g) => g.length))
  const out: number[][] = []
  for (let r = 0; r < rows; r++) {
    const row = raw.map((g) => g[r])
    if (row.every(isNumber)) out.push(row)
  }
  return out
}

/**
 * Greenhouse-Geisser epsilon: how far the groups' differences stray from equal spread (sphericity). 1 means no
 * departure, the lowest possible value is 1 / (groups - 1). Worked out from the covariance matrix of the groups
 * over the samples, centered on its rows, columns and overall mean.
 */
export function geisserGreenhouseEpsilon(rows: number[][]): number {
  const k = rows[0]?.length ?? 0
  const n = rows.length
  if (k < 3 || n < 2) return 1
  const means = Array.from({ length: k }, (_, j) => meanOf(rows.map((r) => r[j] ?? 0)))
  const cov = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => sum(rows.map((r) => ((r[a] ?? 0) - (means[a] ?? 0)) * ((r[b] ?? 0) - (means[b] ?? 0)))) / (n - 1)))
  const rowMean = cov.map(meanOf)
  const all = meanOf(rowMean)
  const centered = cov.map((row, a) => row.map((c, b) => c - (rowMean[a] ?? 0) - (rowMean[b] ?? 0) + all))
  const trace = sum(centered.map((row, a) => row[a] ?? 0))
  const squares = sum(centered.flat().map((c) => c * c))
  const epsilon = trace ** 2 / ((k - 1) * squares)
  return Number.isFinite(epsilon) ? Math.min(1, Math.max(1 / (k - 1), epsilon)) : 1
}

/**
 * Repeated-measures ANOVA (rows are the samples) without assuming sphericity: the degrees of
 * freedom are multiplied by the Geisser-Greenhouse epsilon before the p value is read off. The pairs are then
 * compared with Tukey's test, each pair on its own differences only (a paired t-test with n - 1 degrees of
 * freedom), so one group's spread doesn't leak into another pair.
 */
function repeatedAnova(raw: (number | null)[][], effect: boolean): TestResult | undefined {
  const rows = completeRows(raw)
  const k = raw.length
  const n = rows.length
  if (k < 2 || n < 2) return undefined
  const grand = meanOf(rows.flat())
  const colMeans = raw.map((_, j) => meanOf(rows.map((r) => r[j] ?? 0)))
  const rowMeans = rows.map(meanOf)
  const ssTreat = n * sum(colMeans.map((m) => (m - grand) ** 2))
  const ssSubject = k * sum(rowMeans.map((m) => (m - grand) ** 2))
  const ssTotal = sum(rows.flat().map((x) => (x - grand) ** 2))
  const ssError = ssTotal - ssTreat - ssSubject
  const epsilon = geisserGreenhouseEpsilon(rows)
  const df1 = (k - 1) * epsilon
  const df2 = (k - 1) * (n - 1) * epsilon
  const mse = ssError / ((k - 1) * (n - 1))
  if (mse <= 0) return undefined
  const f = ssTreat / (k - 1) / mse
  const p = 1 - jStat.centralF.cdf(f, df1, df2)
  const partialEta = ssTreat / (ssTreat + ssError)
  if (![f, p, partialEta].every(Number.isFinite)) return undefined
  const line = `Repeated-measures ANOVA (${n} samples), Geisser-Greenhouse corrected, ε = ${fmt(epsilon)}, F(${fmt(df1)}, ${fmt(df2)}) = ${fmt(f)}, ${formatP(p)}${effect ? `, partial η² = ${fmt(partialEta)}` : ''}`
  const pairDf = n - 1
  if (tukeyTooSmall(pairDf)) return { comparisons: [], note: `${line}; ${TOO_SMALL}` }
  const comparisons: Comparison[] = []
  for (let a = 0; a < k; a++)
    for (let b = a + 1; b < k; b++) {
      const d = rows.map((r) => (r[a] ?? 0) - (r[b] ?? 0))
      const spread = Math.sqrt(varianceOf(d) / n)
      const md = meanOf(d)
      const pValue = spread === 0 ? (md === 0 ? 1 : 0) : clampP(1 - jStat.tukey.cdf((Math.abs(md) / spread) * Math.SQRT2, k, pairDf))
      comparisons.push({ a, b, p: pValue })
    }
  return { comparisons, note: `${line}; Tukey's multiple comparisons, each pair on its own differences.` }
}

function kruskalDunn(groups: number[][], correction: Correction): TestResult | undefined {
  const used = groups.flatMap((g, i) => (g.length > 0 ? [{ g, i }] : []))
  const N = sum(used.map(({ g }) => g.length))
  if (used.length < 2 || N < 3) return undefined
  const { ranks, ties } = rank(used.flatMap(({ g }) => g))
  let at = 0
  const meanRanks = used.map(({ g }) => {
    const r = ranks.slice(at, at + g.length)
    at += g.length
    return meanOf(r)
  })
  const tieFactor = 1 - tieSum(ties) / (N ** 3 - N)
  if (tieFactor === 0) return undefined
  const h = ((12 / (N * (N + 1))) * sum(used.map(({ g }, j) => g.length * ((meanRanks[j] ?? 0) - (N + 1) / 2) ** 2))) / tieFactor
  const df = used.length - 1
  const p = 1 - jStat.chisquare.cdf(h, df)
  const spread = (N * (N + 1)) / 12 - tieSum(ties) / (12 * (N - 1))
  const pairs: { a: number; b: number; p: number }[] = []
  for (let x = 0; x < used.length; x++)
    for (let y = x + 1; y < used.length; y++) {
      const gx = used[x]
      const gy = used[y]
      if (!gx || !gy) continue
      const z = ((meanRanks[x] ?? 0) - (meanRanks[y] ?? 0)) / Math.sqrt(spread * (1 / gx.g.length + 1 / gy.g.length))
      pairs.push({ a: gx.i, b: gy.i, p: twoSidedZ(z) })
    }
  const adjusted = adjust(pairs.map((c) => c.p), correction)
  return {
    comparisons: pairs.map((c, i) => ({ ...c, p: adjusted[i] ?? 1 })),
    note: `Kruskal-Wallis, H(${df}) = ${fmt(h)}, ${formatP(p)}; Dunn's multiple comparisons, ${correctionName(correction)}-corrected.`,
  }
}

function friedman(raw: (number | null)[][], correction: Correction): TestResult | undefined {
  const rows = completeRows(raw)
  const k = raw.length
  const n = rows.length
  if (k < 2 || n < 2) return undefined
  const rankSums = new Array<number>(k).fill(0)
  let tieTerm = 0
  for (const row of rows) {
    const { ranks, ties } = rank(row)
    ranks.forEach((r, j) => (rankSums[j] = (rankSums[j] ?? 0) + r))
    tieTerm += tieSum(ties)
  }
  const denominator = n * k * (k + 1) - tieTerm / (k - 1)
  if (denominator <= 0) return undefined
  const chi = (12 * sum(rankSums.map((r) => (r - (n * (k + 1)) / 2) ** 2))) / denominator
  const p = 1 - jStat.chisquare.cdf(chi, k - 1)
  const se = Math.sqrt((k * (k + 1)) / (6 * n))
  const pairs: Comparison[] = []
  for (let a = 0; a < k; a++)
    for (let b = a + 1; b < k; b++) pairs.push({ a, b, p: twoSidedZ(((rankSums[a] ?? 0) - (rankSums[b] ?? 0)) / n / se) })
  const adjusted = adjust(pairs.map((c) => c.p), correction)
  return {
    comparisons: pairs.map((c, i) => ({ ...c, p: adjusted[i] ?? 1 })),
    note: `Friedman test (${n} samples), χ²(${k - 1}) = ${fmt(chi)}, ${formatP(p)}; Dunn's multiple comparisons, ${correctionName(correction)}-corrected.`,
  }
}

function points(raw: (number | null)[][], names: string[] | undefined): { x: number; y: number }[] {
  const numeric = names?.length === raw.length && names.every((name) => name.trim() !== '' && Number.isFinite(Number(name.replace(',', '.'))))
  return raw.flatMap((g, i) => numbers(g).map((y) => ({ x: numeric ? Number(names[i]?.replace(',', '.')) : i + 1, y })))
}

export function pearson(xs: number[], ys: number[]): { r: number; p: number } | undefined {
  const n = xs.length
  if (n < 3) return undefined
  const mx = meanOf(xs)
  const my = meanOf(ys)
  const sxy = sum(xs.map((x, i) => (x - mx) * ((ys[i] ?? 0) - my)))
  const sxx = sum(xs.map((x) => (x - mx) ** 2))
  const syy = sum(ys.map((y) => (y - my) ** 2))
  if (sxx === 0 || syy === 0) return undefined
  const r = sxy / Math.sqrt(sxx * syy)
  if (Math.abs(r) >= 1) return { r, p: 0 }
  return { r, p: twoSidedT((r * Math.sqrt(n - 2)) / Math.sqrt(1 - r * r), n - 2) }
}

export const SPEARMAN_EXACT_MAX = 10

/**
 * Exact two-sided p of Spearman's r for n pairs with no ties: the share of all n! orderings whose sum of squared
 * rank differences is as small as this one (or as large as its mirror image). The orderings are counted by
 * filling the places one at a time, remembering which ranks are used and the sum so far.
 */
export function spearmanExactP(n: number, sumSquares: number): number {
  const top = (n * (n * n - 1)) / 3
  const counts: Float64Array[] = Array.from({ length: 1 << n }, () => new Float64Array(0))
  counts[0] = new Float64Array(top + 1)
  counts[0][0] = 1
  for (let mask = 0; mask < 1 << n; mask++) {
    const here = counts[mask]
    if (!here || here.length === 0) continue
    let place = 0
    for (let b = 0; b < n; b++) if (mask & (1 << b)) place++
    for (let j = 0; j < n; j++) {
      if (mask & (1 << j)) continue
      const next = mask | (1 << j)
      const target = counts[next] && counts[next].length > 0 ? counts[next] : (counts[next] = new Float64Array(top + 1))
      const step = (place - j) ** 2
      for (let t = 0; t + step <= top; t++) if (here[t]) target[t + step] = (target[t + step] ?? 0) + (here[t] ?? 0)
    }
    if (mask !== (1 << n) - 1) counts[mask] = new Float64Array(0)
  }
  const all = counts[(1 << n) - 1] ?? new Float64Array(0)
  const limit = Math.min(sumSquares, top - sumSquares)
  let atLeast = 0
  for (let t = 0; t <= limit; t++) atLeast += all[t] ?? 0
  let total = 1
  for (let i = 2; i <= n; i++) total *= i
  return clampP((2 * atLeast) / total)
}

function correlation(test: 'pearson' | 'spearman' | 'regression', raw: (number | null)[][], names: string[] | undefined): TestResult | undefined {
  const pts = points(raw, names)
  const xs = pts.map((pt) => pt.x)
  const ys = pts.map((pt) => pt.y)
  if (test === 'spearman') {
    const rx = rank(xs)
    const ry = rank(ys)
    const result = pearson(rx.ranks, ry.ranks)
    if (!result) return undefined
    const exact = pts.length <= SPEARMAN_EXACT_MAX && rx.ties.length === 0 && ry.ties.length === 0
    const pValue = exact ? spearmanExactP(pts.length, sum(rx.ranks.map((r, i) => (r - (ry.ranks[i] ?? 0)) ** 2))) : result.p
    return { comparisons: [], note: `Spearman correlation, r = ${fmt(result.r)}, n = ${pts.length}, ${formatP(pValue)} (${exact ? 'exact' : 'approximate, from t'}).` }
  }
  const result = pearson(xs, ys)
  if (!result) return undefined
  if (test === 'pearson') return { comparisons: [], note: `Pearson correlation, r = ${fmt(result.r)}, n = ${pts.length}, ${formatP(result.p)}.` }
  const mx = meanOf(xs)
  const my = meanOf(ys)
  const slope = sum(xs.map((x, i) => (x - mx) * ((ys[i] ?? 0) - my))) / sum(xs.map((x) => (x - mx) ** 2))
  const intercept = my - slope * mx
  return { comparisons: [], note: `Linear regression, y = ${fmt(slope)}x ${intercept < 0 ? '−' : '+'} ${fmt(Math.abs(intercept))}, R² = ${fmt(result.r ** 2)}, ${formatP(result.p)}.` }
}

function linearTrend(groups: number[][], names: string[] | undefined): TestResult | undefined {
  const anova = oneWayAnova(groups)
  if (!anova) return undefined
  const used = groups.flatMap((g, i) => (g.length > 0 ? [{ g, i }] : []))
  const xs = used.map(({ i }) => {
    const value = Number(names?.[i]?.replace(',', '.'))
    return names?.every((name) => Number.isFinite(Number(name.replace(',', '.'))) && name.trim() !== '') ? value : i + 1
  })
  const n = sum(used.map(({ g }) => g.length))
  const mx = sum(used.map(({ g }, j) => g.length * (xs[j] ?? 0))) / n
  const c = xs.map((x) => x - mx)
  const estimate = sum(used.map(({ g }, j) => (c[j] ?? 0) * meanOf(g) * g.length))
  const se = Math.sqrt(anova.mse * sum(used.map(({ g }, j) => (c[j] ?? 0) ** 2 * g.length)))
  if (se === 0) return undefined
  const t = estimate / se
  const p = twoSidedT(t, anova.df2)
  return { comparisons: [], note: `Test for linear trend after one-way ANOVA, F(1, ${anova.df2}) = ${fmt(t * t)}, ${formatP(p)}; ${estimate >= 0 ? 'rising' : 'falling'}.` }
}

/** poly as in Royston's algorithm: c₀ + c₁x + c₂x² + … */
const poly = (c: number[], x: number) => c.reduceRight((acc, coefficient) => acc * x + coefficient, 0)

/** Shapiro-Wilk W and its p (Royston's 1995 method, as R's shapiro.test), for 3 to 5000 values. */
export function shapiroWilk(values: number[]): { w: number; p: number } | undefined {
  const x = [...values].sort((a, b) => a - b)
  const n = x.length
  if (n < 3 || n > 5000) return undefined
  const range = (x[n - 1] ?? 0) - (x[0] ?? 0)
  if (range === 0) return undefined
  const half = Math.floor(n / 2)
  const a = new Array<number>(half).fill(0)
  if (n === 3) a[0] = Math.SQRT1_2
  else {
    // Expected normal scores of the lowest half (negative), as in Royston's algorithm.
    const m = Array.from({ length: half }, (_, i) => jStat.normal.inv((i + 1 - 0.375) / (n + 0.25), 0, 1))
    const summ2 = 2 * sum(m.map((v) => v * v))
    const ssumm2 = Math.sqrt(summ2)
    const rsn = 1 / Math.sqrt(n)
    const a1 = poly([0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056], rsn) - (m[0] ?? 0) / ssumm2
    let start: number
    let fac: number
    if (n > 5) {
      start = 2
      const a2 = -(m[1] ?? 0) / ssumm2 + poly([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], rsn)
      fac = Math.sqrt((summ2 - 2 * (m[0] ?? 0) ** 2 - 2 * (m[1] ?? 0) ** 2) / (1 - 2 * a1 ** 2 - 2 * a2 ** 2))
      a[1] = a2
    } else {
      start = 1
      fac = Math.sqrt((summ2 - 2 * (m[0] ?? 0) ** 2) / (1 - 2 * a1 ** 2))
    }
    a[0] = a1
    for (let i = start; i < half; i++) a[i] = -(m[i] ?? 0) / fac
  }
  const mean = meanOf(x)
  const ss = sum(x.map((v) => (v - mean) ** 2))
  const top = sum(a.map((ai, i) => ai * ((x[i] ?? 0) - (x[n - 1 - i] ?? 0))))
  const w = Math.min((top * top) / ss, 1)
  if (n === 3) return { w, p: clampP((6 / Math.PI) * (Math.asin(Math.sqrt(w)) - Math.asin(Math.sqrt(0.75)))) }
  const w1 = Math.log(1 - w)
  if (n <= 11) {
    const gamma = poly([-2.273, 0.459], n)
    if (w1 >= gamma) return { w, p: 0 }
    const y = -Math.log(gamma - w1)
    const mean2 = poly([0.544, -0.39978, 0.025054, -6.714e-4], n)
    const s = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n))
    return { w, p: clampP(1 - normalCdf((y - mean2) / s)) }
  }
  const xx = Math.log(n)
  const mean2 = poly([-1.5861, -0.31082, -0.083751, 0.0038915], xx)
  const s = Math.exp(poly([-0.4803, -0.082676, 0.0030302], xx))
  return { w, p: clampP(1 - normalCdf((w1 - mean2) / s)) }
}

export function brownForsythe(groups: number[][]): { f: number; df1: number; df2: number; p: number } | undefined {
  return oneWayAnova(groups.filter((g) => g.length > 0).map((g) => g.map((x) => Math.abs(x - median(g)))))
}

function againstFirst(raw: (number | null)[][], test: (first: (number | null)[], other: (number | null)[]) => number | undefined, name: string, correction: Correction, extra = ''): TestResult | undefined {
  const first = raw[0] ?? []
  const found = raw.slice(1).flatMap((other, i) => {
    const p = test(first, other)
    return p === undefined || !Number.isFinite(p) ? [] : [{ a: 0, b: i + 1, p }]
  })
  if (found.length === 0) return undefined
  const adjusted = adjust(found.map((c) => c.p), correction)
  const many = found.length > 1
  return {
    comparisons: found.map((c, i) => ({ ...c, p: adjusted[i] ?? 1 })),
    note: many ? `${name}, each group against the first, ${correctionName(correction)}-corrected for ${found.length} comparisons${extra}.` : `${name}${extra}.`,
  }
}

function againstValue(raw: (number | null)[][], test: (values: number[]) => number | undefined, name: string, value: number, correction: Correction): TestResult | undefined {
  const found = raw.flatMap((g, i) => {
    const p = test(numbers(g))
    return p === undefined || !Number.isFinite(p) ? [] : [{ a: i, b: i, p }]
  })
  if (found.length === 0) return undefined
  const adjusted = adjust(found.map((c) => c.p), correction)
  const many = found.length > 1
  return {
    comparisons: found.map((c, i) => ({ ...c, p: adjusted[i] ?? 1 })),
    note: `${name} against ${fmt(value)}${many ? `, ${correctionName(correction)}-corrected for ${found.length} groups` : ''}.`,
  }
}

const differences = (a: (number | null)[], b: (number | null)[]) =>
  a.flatMap((x, i) => {
    const y = b[i]
    return isNumber(x) && isNumber(y) ? [y - x] : []
  })

function clean(result: TestResult | undefined): TestResult | undefined {
  if (!result) return undefined
  if (/NaN|Infinity/.test(result.note)) return undefined
  return { ...result, comparisons: result.comparisons.filter((c) => Number.isFinite(c.p)) }
}

const recent = new Map<string, TestResult | undefined>()

export function runTest(test: StatTest, groupValues: (number | null)[][], options: TestOptions = {}): TestResult | undefined {
  const key = JSON.stringify([test, groupValues, options])
  if (recent.has(key)) return recent.get(key)
  const result = clean(computeTest(test, groupValues, options))
  if (recent.size > 50) recent.delete(recent.keys().next().value ?? '')
  recent.set(key, result)
  return result
}

function computeTest(test: StatTest, groupValues: (number | null)[][], options: TestOptions): TestResult | undefined {
  const groups = groupValues.map(numbers)
  const correction = options.correction ?? defaultCorrection(test)
  const effect = options.effectSize ?? false
  const value = options.value ?? 0
  const useWelch = options.welch ?? true
  const effectNote = (paired: boolean) => {
    if (!effect) return ''
    const ds = groupValues.slice(1).flatMap((g, i) => {
      if (paired) {
        const d = differences(groupValues[0] ?? [], g)
        const sd = d.length > 1 ? Math.sqrt(varianceOf(d)) : 0
        return sd > 0 ? [`${groupValues.length > 2 ? `group ${i + 2}: ` : ''}d = ${fmt(meanOf(d) / sd)}`] : []
      }
      const d = cohensD(groups[0] ?? [], numbers(g))
      return d === undefined ? [] : [`${groupValues.length > 2 ? `group ${i + 2}: ` : ''}d = ${fmt(d)}`]
    })
    return ds.length ? `; Cohen's ${ds.join(', ')}` : ''
  }
  switch (test) {
    case 'ttest':
      return againstFirst(groupValues, (a, b) => tTest(numbers(a), numbers(b), useWelch), useWelch ? "Welch's unpaired t-test" : "Student's unpaired t-test", correction, effectNote(false))
    case 'anova':
      return anovaTukey(groups, effect)
    case 'mannwhitney':
      return againstFirst(groupValues, (a, b) => mannWhitney(numbers(a), numbers(b)), 'Mann-Whitney U test', correction)
    case 'paired':
      return againstFirst(groupValues, (a, b) => pairedT(differences(a, b)), 'Paired t-test (rows paired)', correction, effectNote(true))
    case 'control':
      return anovaDunnett(groups, effect)
    case 'kruskal':
      return kruskalDunn(groups, correction)
    case 'wilcoxon':
      return againstFirst(groupValues, (a, b) => wilcoxonSignedRank(differences(a, b)), 'Wilcoxon signed-rank test (rows paired)', correction)
    case 'rmanova':
      return repeatedAnova(groupValues, effect)
    case 'welchanova':
      return welchGamesHowell(groups, effect)
    case 'friedman':
      return friedman(groupValues, correction)
    case 'pearson':
    case 'spearman':
    case 'regression':
      return correlation(test, groupValues, options.names)
    case 'onesample':
      return againstValue(groupValues, (v) => oneSampleT(v, value), 'One-sample t-test', value, correction)
    case 'onesamplewilcoxon':
      return againstValue(groupValues, (v) => wilcoxonSignedRank(v, value), 'One-sample Wilcoxon signed-rank test', value, correction)
    case 'trend':
      return linearTrend(groups, options.names)
    case 'shapiro': {
      const results = groups.map((g, i) => ({ i, r: shapiroWilk(g) }))
      const done = results.filter((x) => x.r)
      if (done.length === 0) return undefined
      const parts = done.map(({ i, r }) => `${options.names?.[i] ?? `group ${i + 1}`}: W = ${fmt(r?.w ?? 0)}, ${formatP(r?.p ?? 1)}`)
      return { comparisons: [], note: `Shapiro-Wilk normality test (p < 0.05: not bell-shaped). ${parts.join('; ')}.` }
    }
    case 'brownforsythe': {
      const r = brownForsythe(groups)
      if (!r) {
        const flat = flatGroups(groups.filter((g) => g.length > 0).map((g) => g.map((x) => Math.abs(x - median(g)))), 'Brown-Forsythe test for equal spread')
        return flat && { comparisons: [], note: 'Brown-Forsythe test for equal spread: too few different values in each group to compare their spread.' }
      }
      return { comparisons: [], note: `Brown-Forsythe test for equal spread, F(${r.df1}, ${r.df2}) = ${fmt(r.f)}, ${formatP(r.p)} (p < 0.05: the groups spread differently).` }
    }
    case 'none':
    case 'twoway':
      return undefined
  }
}

function residualSS(X: number[][], y: number[]): number | undefined {
  const p = X[0]?.length ?? 0
  const a = Array.from({ length: p }, () => Array<number>(p + 1).fill(0))
  X.forEach((row, r) =>
    a.forEach((ai, i) => {
      const xi = row[i] ?? 0
      row.forEach((xj, j) => (ai[j] = (ai[j] ?? 0) + xi * xj))
      ai[p] = (ai[p] ?? 0) + xi * (y[r] ?? 0)
    }),
  )
  const at = (r: number, c: number) => a[r]?.[c] ?? 0
  const scale = Math.max(1, ...a.map((_, i) => Math.abs(at(i, i))))
  for (let col = 0; col < p; col++) {
    let pivot = col
    for (let r = col + 1; r < p; r++) if (Math.abs(at(r, col)) > Math.abs(at(pivot, col))) pivot = r
    if (Math.abs(at(pivot, col)) < 1e-12 * scale) return undefined
    const top = a[pivot] ?? []
    a[pivot] = a[col] ?? []
    a[col] = top
    a.forEach((row, r) => {
      const factor = r === col ? 0 : (row[col] ?? 0) / (top[col] ?? 1)
      if (factor !== 0) for (let c = col; c <= p; c++) row[c] = (row[c] ?? 0) - factor * (top[c] ?? 0)
    })
  }
  const beta = a.map((_, i) => at(i, p) / at(i, i))
  return sum(X.map((row, r) => ((y[r] ?? 0) - sum(row.map((x, i) => x * (beta[i] ?? 0)))) ** 2))
}

export type TwoWayOptions = {
  effectSize?: boolean
  factor?: string
  names?: string[]
}

export type TwoWayAnova = {
  effects: { name: string; ss: number; df: number; f: number; p: number; eta2: number }[]
  dfError: number
  mse: number
}

/**
 * An ordinary two-way ANOVA of `cells` ([group][sub-group] replicates), as
 * statistics software does it: every cell needs a value, and unequal cell sizes use type III
 * sums of squares (the regression approach, with effect coding: each effect is
 * what the full model loses without it). Undefined when it can't be done.
 */
export function twoWayAnova(cells: number[][][], factor = ''): TwoWayAnova | undefined {
  const a = cells.length
  const b = Math.max(0, ...cells.map((row) => row.length))
  if (a < 2 || b < 2 || cells.some((row) => row.length < b || row.some((cell) => cell.length === 0))) return undefined
  const n = sum(cells.map((row) => sum(row.map((cell) => cell.length))))
  const dfError = n - a * b
  if (dfError < 1) return undefined
  const within = sum(cells.flatMap((row) => row.map((cell) => sum(cell.map((x) => (x - meanOf(cell)) ** 2)))))
  if (!(within > 0)) return undefined
  const code = (level: number, levels: number) => Array.from({ length: levels - 1 }, (_, i) => (level === levels - 1 ? -1 : level === i ? 1 : 0))
  const rows: { g: number[]; s: number[]; gs: number[]; y: number }[] = []
  cells.forEach((row, i) =>
    row.forEach((cell, j) => {
      const g = code(i, a)
      const s = code(j, b)
      for (const y of cell) rows.push({ g, s, gs: g.flatMap((x) => s.map((z) => x * z)), y })
    }),
  )
  const ys = rows.map((r) => r.y)
  const without = (part: 'g' | 's' | 'gs') => residualSS(rows.map((r) => [1, ...(part === 'g' ? [] : r.g), ...(part === 's' ? [] : r.s), ...(part === 'gs' ? [] : r.gs)]), ys)
  const mse = within / dfError
  const effects = (
    [
      ['g', factor || 'groups', a - 1],
      ['s', 'sub-groups', b - 1],
      ['gs', 'interaction', (a - 1) * (b - 1)],
    ] as const
  ).map(([part, name, df]) => {
    const reduced = without(part)
    const ss = Math.max((reduced ?? NaN) - within, 0)
    const f = ss / df / mse
    return { name, ss, df, f, p: clampP(1 - jStat.centralF.cdf(f, df, dfError)), eta2: ss / (ss + within) }
  })
  return effects.every((e) => Number.isFinite(e.f) && Number.isFinite(e.p)) ? { effects, dfError, mse } : undefined
}

const recentTwoWay = new Map<string, TestResult | undefined>()

/**
 * Two-way ANOVA for grouped bars, then the sub-groups compared within each
 * group, using the ANOVA's pooled spread and its degrees of freedom: with two
 * sub-groups, a t test per group with Šidák's correction over all of them
 * (the usual choice for "compare each cell mean with the other in that row");
 * with three or more, Tukey's test among the sub-groups of each group.
 * A comparison's a and b are cells: sub-group j of group i is i × (sub-groups) + j.
 */
export function runTwoWay(raw: (number | null)[][][], options: TwoWayOptions = {}): TestResult | undefined {
  const key = JSON.stringify([raw, options])
  if (recentTwoWay.has(key)) return recentTwoWay.get(key)
  const result = clean(computeTwoWay(raw, options))
  if (recentTwoWay.size > 50) recentTwoWay.delete(recentTwoWay.keys().next().value ?? '')
  recentTwoWay.set(key, result)
  return result
}

function computeTwoWay(raw: (number | null)[][][], options: TwoWayOptions): TestResult | undefined {
  const cells = raw.map((row) => row.map(numbers))
  const a = cells.length
  const b = Math.max(0, ...cells.map((row) => row.length))
  if (a < 2 || b < 2) return { comparisons: [], note: 'Two-way ANOVA needs at least two groups and two sub-groups.' }
  if (cells.some((row) => row.length < b || row.some((cell) => cell.length === 0))) return { comparisons: [], note: 'Two-way ANOVA needs at least one value in every group and sub-group.' }
  const anova = twoWayAnova(cells, options.factor)
  if (!anova) {
    const n = sum(cells.map((row) => sum(row.map((cell) => cell.length))))
    return { comparisons: [], note: n - a * b < 1 ? 'Two-way ANOVA needs more than one value in at least one group and sub-group.' : "Two-way ANOVA: the values in each group and sub-group are all the same, so F can't be computed." }
  }
  const effects = anova.effects.map((e) => `${e.name} F(${e.df}, ${anova.dfError}) = ${fmt(e.f)}, ${formatP(e.p)}${options.effectSize ? `, partial η² = ${fmt(e.eta2)}` : ''}`)
  const comparisons: Comparison[] = []
  const pairs = a * ((b * (b - 1)) / 2)
  cells.forEach((row, i) => {
    for (let j1 = 0; j1 < b; j1++)
      for (let j2 = j1 + 1; j2 < b; j2++) {
        const x = row[j1] ?? []
        const y = row[j2] ?? []
        const diff = Math.abs(meanOf(x) - meanOf(y))
        const se = Math.sqrt(anova.mse * (1 / x.length + 1 / y.length))
        let p: number
        if (b === 2) {
          const single = twoSidedT(diff / se, anova.dfError)
          // Šidák over every comparison: 1 - (1 - p)^m, worked out so a tiny p keeps its digits.
          p = -Math.expm1(pairs * Math.log1p(-Math.min(single, 1 - 1e-16)))
          if (single >= 1) p = 1
        } else p = tukeyTooSmall(anova.dfError) ? NaN : 1 - jStat.tukey.cdf(diff / (se / Math.SQRT2), b, anova.dfError)
        comparisons.push({ a: i * b + j1, b: i * b + j2, p: clampP(p) })
      }
  })
  const post = b === 2 ? "Šidák's multiple comparisons of the sub-groups within each group" : tukeyTooSmall(anova.dfError) ? TOO_SMALL.replace('.', '') : "Tukey's multiple comparisons of the sub-groups within each group"
  return { comparisons, note: `Two-way ANOVA: ${effects.join('; ')}; ${post}.` }
}
