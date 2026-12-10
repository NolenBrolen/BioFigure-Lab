/** 95% limits of agreement: bias ± 1.96 SD of the differences (sample SD, n − 1), as Bland and Altman (1986) draw them. */
import type { ChartData } from './chart-model'
import { plainSeries, type XyGuide, type XyPoint, type XyScene } from './chart-xy'

export type BlandAltmanSettings = {
  difference: 'absolute' | 'percent'
  values: boolean
  color: string
}

export const BLAND_ALTMAN_DEFAULTS: BlandAltmanSettings = { difference: 'absolute', values: true, color: '#0072B2' }

export const blandAltmanSettings = (chart: Pick<ChartData, 'blandAltman'>): BlandAltmanSettings => ({ ...BLAND_ALTMAN_DEFAULTS, ...chart.blandAltman })

export type Agreement = { points: XyPoint[]; n: number; bias: number; sd: number; lower: number; upper: number }

export function agreement(first: readonly (number | null)[], second: readonly (number | null)[], difference: BlandAltmanSettings['difference'] = 'absolute'): Agreement | undefined {
  const points: XyPoint[] = []
  const rows = Math.min(first.length, second.length)
  for (let row = 0; row < rows; row++) {
    const a = first[row]
    const b = second[row]
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) continue
    const mean = (a + b) / 2
    if (difference === 'percent' && mean === 0) continue
    points.push({ x: mean, y: difference === 'percent' ? (100 * (a - b)) / mean : a - b, row })
  }
  const n = points.length
  if (n === 0) return undefined
  const bias = points.reduce((sum, p) => sum + p.y, 0) / n
  const sd = n > 1 ? Math.sqrt(points.reduce((sum, p) => sum + (p.y - bias) ** 2, 0) / (n - 1)) : 0
  return { points, n, bias, sd, lower: bias - 1.96 * sd, upper: bias + 1.96 * sd }
}

const shown = (v: number, unit: string) => `${String(Number(v.toPrecision(3))).replace('-', '−')}${unit}`

const pad = (a: Agreement) => (a.upper - a.lower) / 6 || Math.abs(a.bias) / 4 || 1

export function blandAltmanScene(chart: ChartData): XyScene {
  const s = blandAltmanSettings(chart)
  const found = agreement(chart.groups[0]?.values ?? [], chart.groups[1]?.values ?? [], s.difference)
  const unit = s.difference === 'percent' ? '%' : ''
  const guide = (value: number, name: string, more: Partial<XyGuide> = {}): XyGuide => ({ value, ...more, ...(s.values ? { label: `${name} ${shown(value, unit)}` } : {}) })
  const across: XyGuide[] = []
  if (found) {
    across.push(guide(found.bias, 'Mean'))
    if (found.n > 1) across.push(guide(found.upper, '+1.96 SD', { dashed: true }), guide(found.lower, '−1.96 SD', { dashed: true, labelBelow: true }))
  }
  return {
    series: [plainSeries('Pairs', s.color, found?.points ?? [])],
    fits: [],
    x: { log: false, min: chart.xy?.xMin ?? null, max: chart.xy?.xMax ?? null },
    y: { log: false, min: chart.yMin, max: chart.yMax, ...(found ? { extent: [found.lower - pad(found), found.upper + pad(found)] } : {}) },
    across,
    upright: [],
    names: [],
    notes: [],
    legend: false,
    thin: false,
    identityLine: false,
  }
}

export function blandAltmanStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'yUnit' | 'legend' | 'blandAltman'> {
  const lab = [4.2, 4.8, 5.1, 5.5, 5.9, 6.3, 6.8, 7.2, 7.6, 8.1, 8.5, 9.0, 9.6, 10.2, 10.9, 11.5, 12.3, 13.0, 13.8, 14.6, 15.5, 16.4, 17.8, 19.2]
  const offsets = [0.3, -0.2, 0.4, 0.1, 0.6, -0.1, 0.5, 0.2, -0.3, 0.7, 0.4, 0.0, 0.8, 0.3, -0.4, 0.6, 0.9, 0.2, 0.5, 1.1, 0.1, 0.8, 1.0, 0.6]
  return {
    groups: [
      { name: 'Meter', values: lab.map((v, i) => Number((v + (offsets[i] ?? 0)).toFixed(1))) },
      { name: 'Analyzer', values: lab },
    ],
    xTitle: 'Mean of meter and analyzer (mmol/L)',
    yTitle: 'Meter − analyzer',
    yUnit: 'mmol/L',
    legend: false,
    blandAltman: { ...BLAND_ALTMAN_DEFAULTS },
  }
}
