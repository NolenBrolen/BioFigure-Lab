import type { ChartData } from './chart-model'
import { largest, plainSeries, type XyName, type XyScene } from './chart-xy'

export type VolcanoSettings = {
  foldCut: number
  pCut: number
  top: number
  picked: string
  lines: boolean
  colors: [string, string, string]
}

export const VOLCANO_DEFAULTS: VolcanoSettings = {
  foldCut: 1,
  pCut: 0.05,
  top: 10,
  picked: '',
  lines: true,
  colors: ['#D55E00', '#0072B2', '#BDBDBD'],
}

export const volcanoSettings = (chart: Pick<ChartData, 'volcano'>): VolcanoSettings => ({ ...VOLCANO_DEFAULTS, ...chart.volcano })

export function minusLog10(values: readonly (number | null | undefined)[]): { values: (number | null)[]; zeros: number; already: boolean } {
  let already = false
  for (const v of values) if (typeof v === 'number' && v > 1 && Number.isFinite(v)) already = true
  if (already) return { values: values.map((v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)), zeros: 0, already }
  let zeros = 0
  const out: (number | null)[] = new Array<number | null>(values.length)
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) out[i] = null
    else if (v === 0) {
      zeros++
      out[i] = Infinity
    } else out[i] = -Math.log10(v)
  }
  if (zeros === 0) return { values: out, zeros, already }
  const finiteTop = largest(out.filter((v): v is number => v !== null && Number.isFinite(v)))
  const cap = Number.isFinite(finiteTop) && finiteTop > 0 ? finiteTop : 300
  return { values: out.map((v) => (v === Infinity ? cap : v)), zeros, already }
}

export function minusLogNotes({ zeros, already }: { zeros: number; already: boolean }): string[] {
  return [
    ...(already ? ['p values above 1 found: all values read as −log10 p'] : []),
    ...(zeros > 0 ? [`${zeros} p ${zeros === 1 ? 'value' : 'values'} of 0 drawn at the top`] : []),
  ]
}

export type VolcanoClass = 'up' | 'down' | 'none'

export function volcanoClass(fold: number, minusLogP: number, s: Pick<VolcanoSettings, 'foldCut' | 'pCut'>): VolcanoClass {
  const sure = s.pCut > 0 ? minusLogP >= -Math.log10(s.pCut) - 1e-12 : false
  if (!sure) return 'none'
  const cut = Math.abs(s.foldCut)
  if (fold >= cut) return 'up'
  if (fold <= -cut) return 'down'
  return 'none'
}

const pickedNames = (picked: string): Set<string> => new Set(picked.split(/[\s,;]+/).map((n) => n.trim().toLowerCase()).filter(Boolean))

export function volcanoScene(chart: ChartData): XyScene {
  const s = volcanoSettings(chart)
  const folds = chart.groups[0]?.values ?? []
  const { values: ys, zeros, already } = minusLog10(chart.groups[1]?.values ?? [])
  const names = chart.rowNames ?? []
  const points = { up: [] as { x: number; y: number; row: number }[], down: [] as { x: number; y: number; row: number }[], none: [] as { x: number; y: number; row: number }[] }
  const rows = Math.max(folds.length, ys.length)
  for (let row = 0; row < rows; row++) {
    const x = folds[row]
    const y = ys[row]
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number') continue
    points[volcanoClass(x, y, s)].push({ x, y, row })
  }
  const wanted = pickedNames(s.picked)
  const named: XyName[] = []
  const seen = new Set<number>()
  const nameOf = (row: number) => (names[row] ?? '').trim()
  const add = (p: { x: number; y: number; row: number }) => {
    if (seen.has(p.row) || !nameOf(p.row)) return
    seen.add(p.row)
    named.push({ x: p.x, y: p.y, text: nameOf(p.row) })
  }
  if (wanted.size) for (const p of [...points.up, ...points.down, ...points.none]) if (wanted.has(nameOf(p.row).toLowerCase())) add(p)
  const top = Math.max(0, Math.floor(s.top))
  if (top > 0) {
    const changed = [...points.up, ...points.down].filter((p) => nameOf(p.row))
    changed.sort((a, b) => b.y - a.y || Math.abs(b.x) - Math.abs(a.x))
    changed.slice(0, top).forEach(add)
  }
  const [upColor, downColor, noneColor] = s.colors
  const series = [
    plainSeries(`Not significant (${points.none.length})`, noneColor, points.none),
    plainSeries(`Down (${points.down.length})`, downColor, points.down),
    plainSeries(`Up (${points.up.length})`, upColor, points.up),
  ]
  const cut = Math.abs(s.foldCut)
  const pLine = s.pCut > 0 && s.pCut < 1 ? -Math.log10(s.pCut) : undefined
  const reach = Math.max(cut, largestAbs(points)) || 1
  return {
    series,
    fits: [],
    x: { log: false, min: chart.xy?.xMin ?? null, max: chart.xy?.xMax ?? null, extent: [-reach, reach] },
    y: { log: false, min: chart.yMin, max: chart.yMax, extent: [0] },
    across: s.lines && pLine !== undefined ? [{ value: pLine, dashed: true }] : [],
    upright: s.lines && cut > 0 ? [{ value: -cut, dashed: true }, { value: cut, dashed: true }] : [],
    names: named,
    notes: minusLogNotes({ zeros, already }),
    legend: true,
    thin: true,
    identityLine: false,
  }
}

function largestAbs(points: Record<VolcanoClass, { x: number }[]>): number {
  let m = 0
  for (const list of Object.values(points)) for (const p of list) if (Math.abs(p.x) > m) m = Math.abs(p.x)
  return m
}

function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const EXAMPLE_GENES = ['MYC', 'CDKN1A', 'MKI67', 'TOP2A', 'EGR1', 'FOS', 'VEGFA', 'CCND1', 'SERPINE1', 'IL6', 'CXCL8', 'TP53I3', 'GADD45A', 'MDM2', 'BAX', 'KRT19', 'COL1A1', 'SPP1', 'MMP9', 'CD44']

export function volcanoStart(): Pick<ChartData, 'groups' | 'rowNames' | 'xTitle' | 'yTitle' | 'textStyles' | 'legend' | 'volcano'> {
  const random = seeded(235)
  const normal = () => Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random())
  const folds: number[] = []
  const ps: number[] = []
  const names: string[] = []
  for (let i = 0; i < 600; i++) {
    const changed = i < 60
    const fold = changed ? (i % 2 ? -1 : 1) * (1.2 + random() * 3) : normal() * 0.6
    const z = changed ? 3 + random() * 6 : Math.abs(normal())
    const p = Math.min(1, Math.max(1e-30, Math.exp(-0.717 * z - 0.416 * z * z) * 1.0))
    folds.push(Number(fold.toFixed(3)))
    ps.push(Number(p.toPrecision(3)))
    names.push(EXAMPLE_GENES[i] ?? `GENE${i + 1}`)
  }
  return {
    groups: [
      { name: 'log2 fold change', values: folds },
      { name: 'p value', values: ps },
    ],
    rowNames: names,
    xTitle: 'log2 fold change',
    yTitle: '−log10 p',
    textStyles: { xTitle: [{ start: 3, end: 4, style: { script: 'sub' } }], yTitle: [{ start: 4, end: 6, style: { script: 'sub' } }] },
    legend: true,
    volcano: { ...VOLCANO_DEFAULTS, colors: [...VOLCANO_DEFAULTS.colors] },
  }
}
