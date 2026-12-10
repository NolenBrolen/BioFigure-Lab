
/** Hyndman and Fan's definition 6 (R's type 6): rank q * (n + 1), counted from 1 and interpolated. */
export function quantile(sorted: number[], q: number): number {
  const n = sorted.length
  if (n === 0) return NaN
  const rank = Math.min(Math.max(q * (n + 1), 1), n)
  const low = Math.floor(rank)
  const high = Math.ceil(rank)
  return (sorted[low - 1] ?? 0) + ((sorted[high - 1] ?? 0) - (sorted[low - 1] ?? 0)) * (rank - low)
}

export type BoxStats = { min: number; q1: number; median: number; q3: number; max: number }

export function boxStats(values: number[]): BoxStats | undefined {
  if (values.length === 0) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  return { min: sorted[0] ?? 0, q1: quantile(sorted, 0.25), median: quantile(sorted, 0.5), q3: quantile(sorted, 0.75), max: sorted.at(-1) ?? 0 }
}

/**
/** Silverman's rule: 0.9 × min(SD, IQR / 1.34) × n^-1/5, never under a fiftieth of the spread. */
export function bandwidth(values: number[]): number {
  if (values.length === 0) return 0
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const spread = hi - lo
  if (spread === 0) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const sd = Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / Math.max(values.length - 1, 1))
  const sorted = [...values].sort((a, b) => a - b)
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25)
  const scale = Math.min(sd || spread, iqr / 1.34 || spread)
  return Math.max(0.9 * scale * values.length ** -0.2, spread / 50)
}

export function densityAt(values: number[], at: number, width: number): number {
  if (values.length === 0 || !(width > 0)) return 0
  return values.reduce((sum, v) => sum + Math.exp(-0.5 * ((at - v) / width) ** 2), 0) / (values.length * width * Math.sqrt(2 * Math.PI))
}

export function densityCurve(values: number[], from: number, to: number, steps = 64, width = bandwidth(values)): { value: number; density: number }[] {
  if (values.length === 0 || !(width > 0)) return []
  return Array.from({ length: steps + 1 }, (_, i) => {
    const value = from + ((to - from) * i) / steps
    return { value, density: densityAt(values, value, width) }
  })
}

export function violinProfile(values: number[], steps = 24): { value: number; density: number }[] {
  if (values.length === 0) return []
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (hi === lo) return [{ value: lo, density: 1 }]
  return densityCurve(values, lo, hi, steps)
}

export function niceWidth(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const options = [1, 2, 2.5, 5, 10].map((m) => m * power)
  return options.reduce((best, w) => (Math.abs(Math.log(w / raw)) < Math.abs(Math.log(best / raw)) ? w : best))
}

/** The smaller of Freedman–Diaconis (2 × IQR × n^-1/3) and Sturges' (range / (log2 n + 1)), as numpy's "auto". */
export function autoBinWidth(values: number[]): number {
  if (values.length === 0) return 1
  const sorted = [...values].sort((a, b) => a - b)
  const spread = (sorted.at(-1) ?? 0) - (sorted[0] ?? 0)
  if (spread === 0) return niceWidth(Math.abs(sorted[0] ?? 0) / 10 || 1)
  const sturges = spread / (Math.log2(values.length) + 1)
  const fd = 2 * (quantile(sorted, 0.75) - quantile(sorted, 0.25)) * values.length ** (-1 / 3)
  return niceWidth(fd > 0 ? Math.min(fd, sturges) : sturges)
}

export const MAX_BINS = 200

export type Bins = { start: number; width: number; count: number }

export function binsFor(values: number[], width: number | null): Bins {
  const lo = values.length ? Math.min(...values) : 0
  const hi = values.length ? Math.max(...values) : 1
  let w = width !== null && width > 0 && Number.isFinite(width) ? width : autoBinWidth(values)
  if ((hi - lo) / w > MAX_BINS) w = (hi - lo) / MAX_BINS
  const start = Math.floor(lo / w + 1e-9) * w
  const count = Math.max(1, Math.floor((hi - start) / w + 1e-9) + 1)
  return { start, width: w, count }
}

export function binCounts(values: number[], bins: Bins): number[] {
  const counts = Array.from({ length: bins.count }, () => 0)
  for (const v of values) {
    const at = Math.floor((v - bins.start) / bins.width + 1e-9)
    if (at >= 0 && at < bins.count) counts[at] = (counts[at] ?? 0) + 1
  }
  return counts
}

export function ecdf(values: number[]): { value: number; share: number }[] {
  const sorted = [...values].sort((a, b) => a - b)
  const steps: { value: number; share: number }[] = []
  sorted.forEach((v, i) => {
    const share = (i + 1) / sorted.length
    const last = steps.at(-1)
    if (last && last.value === v) last.share = share
    else steps.push({ value: v, share })
  })
  return steps
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

export const KS_EXACT_LIMIT = 4_000_000

/**
/** The two-sided tail of the Kolmogorov distribution above x, from the two series that converge fastest on each side of 1.18. */
function kolmogorovSf(x: number): number {
  if (x <= 0) return 1
  if (x < 1.18) {
    const y = Math.exp((-Math.PI * Math.PI) / (8 * x * x))
    let sum = 0
    for (let k = 1; k < 50; k += 2) sum += y ** (k * k)
    return Math.min(1, Math.max(0, 1 - (Math.sqrt(2 * Math.PI) / x) * sum))
  }
  let sum = 0
  for (let k = 1; k <= 100; k++) {
    const term = Math.exp(-2 * k * k * x * x)
    sum += (k % 2 ? 1 : -1) * term
    if (term < 1e-17) break
  }
  return Math.min(1, Math.max(0, 2 * sum))
}

/**
/** As scipy's ks_2samp: exact p by Hodges' lattice paths up to KS_EXACT_LIMIT pairs, else the Kolmogorov distribution with Stephens' correction; the exact p assumes no ties. */
export function ksTest(a: number[], b: number[]): { d: number; p: number; exact: boolean } | undefined {
  const n1 = a.length
  const n2 = b.length
  if (n1 === 0 || n2 === 0) return undefined
  const x = [...a].sort((p, q) => p - q)
  const y = [...b].sort((p, q) => p - q)
  let i = 0
  let j = 0
  let d = 0
  while (i < n1 && j < n2) {
    const v = Math.min(x.at(i) ?? Infinity, y.at(j) ?? Infinity)
    while (i < n1 && x[i] === v) i++
    while (j < n2 && y[j] === v) j++
    d = Math.max(d, Math.abs(i / n1 - j / n2))
  }
  if (n1 * n2 > KS_EXACT_LIMIT) {
    const en = Math.sqrt((n1 * n2) / (n1 + n2))
    return { d, p: kolmogorovSf((en + 0.12 + 0.11 / en) * d), exact: false }
  }
  const g = gcd(n1, n2)
  const lcm = (n1 / g) * n2
  const h = Math.round(d * lcm)
  if (h === 0) return { d, p: 1, exact: true }
  const reach = h * g
  const row = new Float64Array(n2 + 1)
  for (let ii = 0; ii <= n1; ii++) {
    for (let jj = 0; jj <= n2; jj++) {
      if (Math.abs(ii * n2 - jj * n1) >= reach) row[jj] = 0
      else if (ii === 0 && jj === 0) row[jj] = 1
      else row[jj] = (ii * (row[jj] ?? 0) + jj * (jj > 0 ? (row[jj - 1] ?? 0) : 0)) / (ii + jj)
    }
  }
  return { d: h / lcm, p: Math.min(1, Math.max(0, 1 - (row[n2] ?? 0))), exact: true }
}

export function beeswarm(heights: number[], radius: number, reach: number): number[] {
  const placed: { x: number; y: number }[] = []
  const offsets = heights.map(() => 0)
  const order = heights.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  const step = radius * 0.5
  for (const { i, y } of order) {
    let x = 0
    for (let k = 0; k <= Math.ceil(reach / step); k++) {
      const clear = (candidate: number) => placed.every((p) => (p.x - candidate) ** 2 + (p.y - y) ** 2 >= (radius * 2) ** 2)
      const options = k === 0 ? [0] : [k * step, -k * step]
      const found = options.find((o) => Math.abs(o) <= reach && clear(o))
      if (found !== undefined) {
        x = found
        break
      }
      x = Math.max(-reach, Math.min(reach, x))
    }
    placed.push({ x, y })
    offsets[i] = x
  }
  return offsets
}

export function tint(color: string, share: number): string {
  const hex = color.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(hex)) return color
  const channel = (at: number) => Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - share) + 255 * share)
  return `#${[0, 2, 4].map((at) => channel(at).toString(16).padStart(2, '0')).join('')}`
}
