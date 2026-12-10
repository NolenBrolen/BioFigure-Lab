import { confidenceEllipse, ellipseOutline } from './chart-ellipse'
import { groupColor, type ChartData } from './chart-model'
import { plainSeries, type XyPoint, type XyScene } from './chart-xy'

export type EllipseSettings = {
  level: number | null
  fill: boolean
}

export const ELLIPSE_DEFAULTS: EllipseSettings = { level: 0.95, fill: true }

export const ELLIPSE_LEVELS = [0.9, 0.95, 0.99] as const

export const ellipseSettings = (chart: Pick<ChartData, 'ellipses'>): EllipseSettings => ({ ...ELLIPSE_DEFAULTS, ...chart.ellipses })

const NO_GROUP = 'No group'

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function ellipseGroups(chart: ChartData): { name: string; points: XyPoint[] }[] {
  const xs = chart.groups[0]?.values ?? []
  const ys = chart.groups[1]?.values ?? []
  const byName = new Map<string, XyPoint[]>()
  for (let row = 0; row < Math.max(xs.length, ys.length); row++) {
    const x = xs[row]
    const y = ys[row]
    if (!finite(x) || !finite(y)) continue
    const name = chart.rowNames?.[row]?.trim() || NO_GROUP
    const list = byName.get(name) ?? []
    if (!byName.has(name)) byName.set(name, list)
    list.push({ x, y, row })
  }
  return [...byName].map(([name, points]) => ({ name, points }))
}

export function ellipsesScene(chart: ChartData): XyScene {
  const s = ellipseSettings(chart)
  const groups = ellipseGroups(chart)
  const series = groups.map((g, i) => plainSeries(g.name, groupColor(chart, i), g.points))
  const ellipses: NonNullable<XyScene['ellipses']> = []
  const without: string[] = []
  if (s.level !== null)
    groups.forEach((g, i) => {
      const e = confidenceEllipse(g.points, s.level ?? 0.95)
      if (e) ellipses.push({ points: ellipseOutline(e), color: groupColor(chart, i), fill: s.fill })
      else without.push(g.name)
    })
  return {
    series,
    fits: [],
    x: { log: false, min: chart.xy?.xMin ?? null, max: chart.xy?.xMax ?? null },
    y: { log: false, min: chart.yMin, max: chart.yMax },
    across: [],
    upright: [],
    names: [],
    notes: without.length ? [`No ellipse for ${without.join(', ')}: needs 3 or more points, not all on one line`] : [],
    legend: true,
    thin: false,
    identityLine: false,
    ellipses,
  }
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

export function ellipsesStart(): Pick<ChartData, 'groups' | 'rowNames' | 'xTitle' | 'yTitle' | 'legend' | 'ellipses'> {
  const random = seeded(239)
  const normal = () => Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random())
  const conditions: [string, number, number, number, number, number][] = [
    ['Control', -6, 1, 2.2, 1.6, 0.4],
    ['LPS', 5, 4, 2.6, 1.4, -0.5],
    ['IFN-γ', 2, -5, 1.8, 2.0, 0.3],
  ]
  const xs: number[] = []
  const ys: number[] = []
  const names: string[] = []
  for (const [name, cx, cy, sx, sy, r] of conditions)
    for (let i = 0; i < 12; i++) {
      const a = normal()
      const b = normal()
      xs.push(Number((cx + sx * a).toFixed(2)))
      ys.push(Number((cy + sy * (r * a + Math.sqrt(1 - r * r) * b)).toFixed(2)))
      names.push(name)
    }
  return {
    groups: [
      { name: 'PC1', values: xs },
      { name: 'PC2', values: ys },
    ],
    rowNames: names,
    xTitle: 'PC1 (41%)',
    yTitle: 'PC2 (23%)',
    legend: true,
    ellipses: { ...ELLIPSE_DEFAULTS },
  }
}
