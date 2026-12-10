import { tint } from './chart-distribution'
import { fitText, groupColor, MIN_TEXT, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type VennRegion = 'A' | 'B' | 'AB' | 'C' | 'AC' | 'BC' | 'ABC'

export const REGIONS_2: readonly VennRegion[] = ['A', 'B', 'AB']
export const REGIONS_3: readonly VennRegion[] = ['A', 'B', 'AB', 'C', 'AC', 'BC', 'ABC']

export type VennSettings = {
  sets: 2 | 3
  input: 'counts' | 'lists'
  counts: Record<VennRegion, number>
  lists: [string, string, string]
  proportional: boolean
}

export const VENN_DEFAULTS: VennSettings = {
  sets: 3,
  input: 'counts',
  counts: { A: 120, B: 95, AB: 34, C: 80, AC: 21, BC: 18, ABC: 12 },
  lists: ['', '', ''],
  proportional: false,
}

export const vennSettings = (chart: ChartData): VennSettings => ({ ...VENN_DEFAULTS, ...chart.venn, counts: { ...VENN_DEFAULTS.counts, ...chart.venn?.counts } })

export function vennStart(): Pick<ChartData, 'groups' | 'yTitle' | 'venn'> {
  return {
    groups: [
      { name: 'Drug A', values: [] },
      { name: 'Drug B', values: [] },
      { name: 'Drug C', values: [] },
    ],
    yTitle: '',
    venn: { ...VENN_DEFAULTS },
  }
}

export const SET_LETTERS = ['A', 'B', 'C'] as const

export const setName = (chart: ChartData, i: number) => chart.groups[i]?.name.trim() || `Set ${SET_LETTERS[i] ?? i + 1}`

export function parseNames(text: string): string[] {
  return [...new Set(text.split(/[\n\r\t,;]+/).map((name) => name.trim()).filter(Boolean))]
}

function regionOf(inA: boolean, inB: boolean, inC: boolean): VennRegion | undefined {
  const key = `${inA ? 'A' : ''}${inB ? 'B' : ''}${inC ? 'C' : ''}`
  return key === '' ? undefined : (key as VennRegion)
}

export function countsFromLists(lists: readonly string[], sets: 2 | 3): Record<VennRegion, number> {
  const counts: Record<VennRegion, number> = { A: 0, B: 0, AB: 0, C: 0, AC: 0, BC: 0, ABC: 0 }
  const named = [0, 1, 2].map((i) => (i < sets ? new Set(parseNames(lists[i] ?? '')) : new Set<string>()))
  const all = new Set(named.flatMap((set) => [...set]))
  for (const name of all) {
    const region = regionOf(named[0]?.has(name) ?? false, named[1]?.has(name) ?? false, named[2]?.has(name) ?? false)
    if (region) counts[region]++
  }
  return counts
}

export function vennCounts(chart: ChartData): Partial<Record<VennRegion, number>> {
  const s = vennSettings(chart)
  const all = s.input === 'lists' ? countsFromLists(s.lists, s.sets) : s.counts
  const regions = s.sets === 2 ? REGIONS_2 : REGIONS_3
  return Object.fromEntries(regions.map((r) => [r, Math.max(0, Math.round(all[r] ?? 0))]))
}

export const setTotal = (counts: Partial<Record<VennRegion, number>>, letter: 'A' | 'B' | 'C') => Object.entries(counts).reduce((sum, [region, n]) => sum + (region.includes(letter) ? (n ?? 0) : 0), 0)

export type Circle = { x: number; y: number; r: number }

const EMPTY_SET_R = 0.06

export function lensArea(r1: number, r2: number, d: number): number {
  if (d >= r1 + r2) return 0
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2
  const a1 = Math.acos(Math.min(1, Math.max(-1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1))))
  const a2 = Math.acos(Math.min(1, Math.max(-1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))))
  const k = (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)
  return r1 * r1 * a1 + r2 * r2 * a2 - 0.5 * Math.sqrt(Math.max(k, 0))
}

export function vennCircles(sets: 2 | 3, counts: Partial<Record<VennRegion, number>>, proportional: boolean): Circle[] {
  if (sets === 3)
    return [
      { x: -0.55, y: -0.32, r: 1 },
      { x: 0.55, y: -0.32, r: 1 },
      { x: 0, y: 0.63, r: 1 },
    ]
  const a = setTotal(counts, 'A')
  const b = setTotal(counts, 'B')
  if (proportional && a > 0 && b <= 0) return [{ x: -0.65, y: 0, r: 1 }, { x: 0.65 + EMPTY_SET_R, y: 0, r: EMPTY_SET_R }]
  if (proportional && b > 0 && a <= 0) return [{ x: -0.65 - EMPTY_SET_R, y: 0, r: EMPTY_SET_R }, { x: 0.65, y: 0, r: 1 }]
  if (!proportional || a <= 0 || b <= 0) return [{ x: -0.55, y: 0, r: 1 }, { x: 0.55, y: 0, r: 1 }]
  const scale = Math.max(a, b)
  const r1 = Math.sqrt(a / scale)
  const r2 = Math.sqrt(b / scale)
  const shared = ((counts.AB ?? 0) / scale) * Math.PI
  let d: number
  if (shared <= 0) d = r1 + r2 + 0.1 * Math.min(r1, r2)
  else if (shared >= Math.PI * Math.min(r1, r2) ** 2 - 1e-12) d = Math.abs(r1 - r2)
  else {
    let lo = Math.abs(r1 - r2)
    let hi = r1 + r2
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2
      if (lensArea(r1, r2, mid) > shared) lo = mid
      else hi = mid
    }
    d = (lo + hi) / 2
  }
  return [{ x: -d / 2, y: 0, r: r1 }, { x: d / 2, y: 0, r: r2 }]
}

const inside = (p: { x: number; y: number }, c: Circle, slack = 1e-9) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + slack

export function overlapOutline(circles: readonly Circle[], steps = 180): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = []
  circles.forEach((c, i) => {
    for (let k = 0; k < steps; k++) {
      const angle = (k / steps) * Math.PI * 2
      const p = { x: c.x + c.r * Math.cos(angle), y: c.y + c.r * Math.sin(angle) }
      if (circles.every((o, j) => j === i || inside(p, o))) points.push(p)
    }
  })
  for (let i = 0; i < circles.length; i++)
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i]
      const b = circles[j]
      if (!a || !b) continue
      for (const p of crossings(a, b)) if (circles.every((o) => inside(p, o, 1e-7))) points.push(p)
    }
  if (points.length < 3) return []
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length
  const my = points.reduce((s, p) => s + p.y, 0) / points.length
  return points.sort((p, q) => Math.atan2(p.y - my, p.x - mx) - Math.atan2(q.y - my, q.x - mx))
}

function crossings(a: Circle, b: Circle): { x: number; y: number }[] {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  if (d === 0 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return []
  const along = (a.r * a.r - b.r * b.r + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(a.r * a.r - along * along, 0))
  const ux = (b.x - a.x) / d
  const uy = (b.y - a.y) / d
  const mx = a.x + ux * along
  const my = a.y + uy * along
  return [
    { x: mx - uy * h, y: my + ux * h },
    { x: mx + uy * h, y: my - ux * h },
  ]
}

export function regionCenter(circles: readonly Circle[], region: VennRegion): { x: number; y: number; room: number } | undefined {
  const member = circles.map((_, i) => region.includes(SET_LETTERS[i] ?? '?'))
  const left = Math.min(...circles.map((c) => c.x - c.r))
  const right = Math.max(...circles.map((c) => c.x + c.r))
  const top = Math.min(...circles.map((c) => c.y - c.r))
  const bottom = Math.max(...circles.map((c) => c.y + c.r))
  const n = 90
  let best: { x: number; y: number; room: number } | undefined
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      const p = { x: left + ((right - left) * i) / n, y: top + ((bottom - top) * j) / n }
      if (!circles.every((c, k) => inside(p, c, 0) === member[k])) continue
      const room = Math.min(...circles.map((c) => Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - c.r)))
      if (!best || room > best.room) best = { ...p, room }
    }
  return best
}

function mix(colors: readonly string[]): string {
  const rgb = colors.map((c) => {
    const hex = c.replace('#', '')
    const full = hex.length === 3 ? [...hex].map((ch) => ch + ch).join('') : hex.slice(0, 6)
    return [0, 2, 4].map((k) => parseInt(full.slice(k, k + 2), 16) || 0)
  })
  const avg = [0, 1, 2].map((k) => Math.round(rgb.reduce((s, c) => s + (c[k] ?? 0), 0) / Math.max(rgb.length, 1)))
  return `#${avg.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const LINE = 1.2

export function drawVenn(chart: ChartData, measure: Measure): ChartDrawing {
  const s = vennSettings(chart)
  const counts = vennCounts(chart)
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, at: number) => measure(line, at, font)
  const texts: ChartText[] = []
  const polygons: ChartDrawing['polygons'] = []
  const polylines: ChartDrawing['polylines'] = []
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number; color?: string }) => texts.push({ size, color: ink, font, ...t })

  const head = fitText(chart.title.trim(), chart.width, headSize, Math.max(MIN_TEXT, headSize * 0.7), (line, at) => measure(line, at, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0

  const names = Array.from({ length: s.sets }, (_, i) => setName(chart, i))
  const nameRoom = chart.width / s.sets
  const nameFits = names.map((name) => fitText(name, nameRoom, size, Math.max(MIN_TEXT, size * 0.7), width, 2))
  const rowDepth = (fits: typeof nameFits) => (fits.length ? Math.max(...fits.map((f) => f.lines.length * f.size * LINE)) + size * 0.4 : 0)
  const aboveDepth = rowDepth(nameFits.slice(0, 2))
  const belowDepth = s.sets === 3 ? rowDepth(nameFits.slice(2)) : 0

  const areaTop = size * 0.4 + (chart.titlePosition === 'top' ? headBlock : 0) + aboveDepth
  const areaBottom = chart.height - captionBlock - (chart.titlePosition === 'bottom' ? headBlock : 0) - belowDepth - size * 0.4
  const areaH = Math.max(areaBottom - areaTop, 20)
  const areaW = Math.max(chart.width - 4, 20)

  const unit = vennCircles(s.sets, counts, s.proportional)
  const left = Math.min(...unit.map((c) => c.x - c.r))
  const right = Math.max(...unit.map((c) => c.x + c.r))
  const top = Math.min(...unit.map((c) => c.y - c.r))
  const bottom = Math.max(...unit.map((c) => c.y + c.r))
  const k = Math.min(areaW / (right - left), areaH / (bottom - top))
  const ox = chart.width / 2 - ((left + right) / 2) * k
  const oy = areaTop + areaH / 2 - ((top + bottom) / 2) * k
  const circles = unit.map((c) => ({ x: ox + c.x * k, y: oy + c.y * k, r: c.r * k }))
  const ring = (c: Circle, steps = 120) => Array.from({ length: steps }, (_, i) => ({ x: c.x + c.r * Math.cos((i / steps) * Math.PI * 2), y: c.y + c.r * Math.sin((i / steps) * Math.PI * 2) }))

  const colors = circles.map((_, i) => groupColor(chart, i))
  const fill = (points: { x: number; y: number }[], color: string) => polygons.push({ points, fill: color, stroke: color, width: 0.5 })
  circles.forEach((c, i) => fill(ring(c), tint(colors[i] ?? ink, 0.72)))
  const groupsOf = s.sets === 2 ? [[0, 1]] : [[0, 1], [0, 2], [1, 2], [0, 1, 2]]
  for (const members of groupsOf) {
    const outline = overlapOutline(members.map((i) => circles[i]).filter((c): c is Circle => c !== undefined))
    if (outline.length) fill(outline, tint(mix(members.map((i) => colors[i] ?? ink)), members.length === 3 ? 0.4 : 0.56))
  }
  circles.forEach((c, i) => {
    const points = ring(c)
    polylines.push({ points: [...points, points[0] ?? { x: c.x + c.r, y: c.y }], color: colors[i] ?? ink, width: 1.25 })
  })

  const regions = s.sets === 2 ? REGIONS_2 : REGIONS_3
  const spots = regions.map((region) => ({ region, n: counts[region] ?? 0, spot: regionCenter(circles, region) })).filter((r) => r.spot && (r.n > 0 || !s.proportional))
  const countSize = Math.max(MIN_TEXT, Math.min(size + 1, ...spots.map(({ n, spot }) => ((spot?.room ?? 0) * 2 * 0.85 * (size + 1)) / Math.max(width(String(n), size + 1), 1e-6))))
  for (const { n, spot } of spots) if (spot) text({ text: String(n), x: spot.x, y: spot.y + countSize * 0.35, size: countSize, anchor: 'middle', role: { kind: 'tick' } })

  names.forEach((_, i) => {
    const c = circles[i]
    const fit = nameFits[i]
    if (!c || !fit) return
    const below = i === 2
    const lineH = fit.size * LINE
    const firstY = below ? c.y + c.r + size * 0.4 + fit.size : c.y - c.r - size * 0.4 - (fit.lines.length - 1) * lineH - fit.size * 0.25
    const widest = Math.max(...fit.lines.map((line) => width(line, fit.size)))
    const x = Math.min(Math.max(c.x, widest / 2), chart.width - widest / 2)
    fit.lines.forEach((line, j) => text({ text: line, x, y: firstY + j * lineH, size: fit.size, anchor: 'middle', role: { kind: 'group', index: i } }))
  })

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : areaBottom + belowDepth + size * 0.4 + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  const plotLeft = Math.min(...circles.map((c) => c.x - c.r))
  const plotTop = Math.min(...circles.map((c) => c.y - c.r))
  return {
    rects: [],
    lines: [],
    gridLines: [],
    polylines,
    polygons,
    dots: [],
    texts,
    plot: { left: plotLeft, top: plotTop, width: Math.max(...circles.map((c) => c.x + c.r)) - plotLeft, height: Math.max(...circles.map((c) => c.y + c.r)) - plotTop, band: 0 },
    horizontal: false,
    crowded: false,
    columns: [],
  }
}
