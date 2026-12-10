import { fitText, groupColor, MIN_TEXT, stats, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type PieSettings = {
  labels: 'inside' | 'outside' | 'none'
  show: 'percent' | 'value'
  order: 'data' | 'largest'
  hole: number
  total: boolean
}

export const PIE_DEFAULTS: PieSettings = { labels: 'outside', show: 'percent', order: 'data', hole: 0.55, total: true }

export const HOLE_MIN = 0.2
export const HOLE_MAX = 0.8

export const pieSettings = (chart: Pick<ChartData, 'pie'>): PieSettings => ({ ...PIE_DEFAULTS, ...chart.pie })

export function pieStart(): Pick<ChartData, 'groups' | 'yTitle' | 'legend' | 'pie'> {
  return {
    groups: [
      { name: 'Luminal A', values: [92] },
      { name: 'Luminal B', values: [51] },
      { name: 'HER2-enriched', values: [28] },
      { name: 'Triple-negative', values: [41] },
    ],
    yTitle: 'Patients',
    legend: false,
    pie: { ...PIE_DEFAULTS },
  }
}

export type PieSlice = {
  group: number
  name: string
  value: number
  color: string
  start: number
  end: number
  percent: number
}

export function roundedPercents(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (!(total > 0)) return values.map(() => 0)
  const exact = values.map((v) => (v / total) * 100)
  const decimals = exact.some((p) => p > 0 && p < 1) ? 1 : 0
  const unit = 10 ** decimals
  const scaled = exact.map((p) => p * unit)
  const floors = scaled.map(Math.floor)
  let left = 100 * unit - floors.reduce((a, b) => a + b, 0)
  const byRemainder = scaled.map((p, i) => ({ i, rest: p - Math.floor(p) })).sort((a, b) => b.rest - a.rest || a.i - b.i)
  for (const { i } of byRemainder) {
    if (left <= 0) break
    floors[i] = (floors[i] ?? 0) + 1
    left--
  }
  return floors.map((f) => f / unit)
}

export function pieSlices(chart: ChartData): PieSlice[] {
  const s = pieSettings(chart)
  const parts = chart.groups.flatMap((g, group) => {
    const value = stats(g.values)?.mean
    return value !== undefined && value > 0 ? [{ group, name: g.name, value, color: groupColor(chart, group) }] : []
  })
  if (s.order === 'largest') parts.sort((a, b) => b.value - a.value || a.group - b.group)
  const total = parts.reduce((a, p) => a + p.value, 0)
  const percents = roundedPercents(parts.map((p) => p.value))
  let at = 0
  return parts.map((p, i) => {
    const start = at
    at += (p.value / total) * Math.PI * 2
    return { ...p, start, end: i === parts.length - 1 ? Math.PI * 2 : at, percent: percents[i] ?? 0 }
  })
}

export const pieTotal = (chart: ChartData): number => pieSlices(chart).reduce((a, p) => a + p.value, 0)

export function pieN(chart: ChartData): number {
  const slices = pieSlices(chart)
  const held = slices.map((sl) => (chart.groups[sl.group]?.values ?? []).filter((v) => v !== null && Number.isFinite(v)).length)
  return held.every((count) => count === 1) ? pieTotal(chart) : held.reduce((a, b) => a + b, 0)
}

const tidy = (v: number) => String(Number(v.toPrecision(6)))

export const sliceNumber = (slice: PieSlice, show: PieSettings['show']) => (show === 'percent' ? `${slice.percent}%` : tidy(slice.value))

export type SideLabel = {
  slice: number
  want: number
  height: number
  y: number
}

export function spreadLabels(labels: Omit<SideLabel, 'y'>[], top: number, bottom: number, gap: number): SideLabel[] | undefined {
  const sorted = [...labels].sort((a, b) => a.want - b.want)
  const needed = sorted.reduce((a, l) => a + l.height, 0) + gap * Math.max(sorted.length - 1, 0)
  if (needed > bottom - top + 1e-6) return undefined
  const placed: SideLabel[] = sorted.map((l) => ({ ...l, y: l.want }))
  let edge = top
  for (const l of placed) {
    l.y = Math.max(l.y, edge + l.height / 2)
    edge = l.y + l.height / 2 + gap
  }
  edge = bottom
  for (const l of [...placed].reverse()) {
    l.y = Math.min(l.y, edge - l.height / 2)
    edge = l.y - l.height / 2 - gap
  }
  return placed
}

const LINE = 1.2
export const PIE_EMPTY = 'No slice to show: all values are 0 or empty'
const LABEL_LINE = 1.35
const STEP = Math.PI / 90

const at = (cx: number, cy: number, angle: number, r: number) => ({ x: cx + Math.sin(angle) * r, y: cy - Math.cos(angle) * r })

function arc(cx: number, cy: number, r: number, from: number, to: number): { x: number; y: number }[] {
  const steps = Math.max(1, Math.ceil((to - from) / STEP))
  return Array.from({ length: steps + 1 }, (_, k) => at(cx, cy, from + ((to - from) * k) / steps, r))
}

function inkOn(color: string): string {
  const hex = color.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(hex)) return '#000000'
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const lum = 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
  return lum > 0.4 ? '#000000' : '#ffffff'
}

type Placed = { slice: PieSlice; index: number; lines: string[]; size: number; right: boolean; y: number; height: number; width: number }

export function drawPie(chart: ChartData, measure: Measure): ChartDrawing {
  const s = pieSettings(chart)
  const donut = chart.kind === 'donut'
  const slices = pieSlices(chart)
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, sz: number) => measure(line, sz, font)
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded' | 'columns'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [] }
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number; color?: string }) => d.texts.push({ size, color: ink, font, ...t })
  const floor = (sz: number) => Math.min(sz, Math.max(MIN_TEXT, sz * 0.7))

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => measure(line, sz, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.6 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottom = chart.height - size * 0.6 - (chart.titlePosition === 'bottom' ? headBlock : 0) - captionBlock

  const legendSlices = chart.legend ? slices : []
  const legendRoom = Math.max(bottom - top, 10)
  const legendSize = legendSlices.length ? Math.max(Math.min(size, legendRoom / (legendSlices.length * 1.6)), Math.min(size, MIN_TEXT)) : size
  const legendWidth = legendSlices.length ? Math.max(...legendSlices.map((sl) => width(sl.name, legendSize))) + legendSize * 1.6 + size : 0
  const left = 0
  const right = chart.width - legendWidth
  const roomW = Math.max(right - left, 20)
  const roomH = Math.max(bottom - top, 20)
  const cx = left + roomW / 2
  const cy = top + roomH / 2

  const labelAngle = (sl: PieSlice) => (slices.length === 1 ? Math.PI / 2 : (sl.start + sl.end) / 2)
  const number = (sl: PieSlice) => sliceNumber(sl, s.show)
  const outsideWanted = s.labels === 'outside'
  const leader = size * 1.2
  const gap = size * 0.25

  const outsideLines = (sl: PieSlice, sz: number, room: number) => [...fitText(sl.name.trim(), room, sz, sz, width).lines, number(sl)]

  const layout = (sz: number, dropped: Set<number>) => {
    const nameRoom = Math.max(chart.width * 0.3, sz * 4)
    const fitsInside = (sl: PieSlice, r: number) => {
      const w = width(number(sl), sz)
      const inner = donut ? r * s.hole : 0
      const mid = donut ? (r + inner) / 2 : r * 0.62
      const span = (sl.end - sl.start) * mid
      return w + sz * 0.4 <= Math.min(span, (r - inner) * 1.6) && sz * 1.1 <= Math.min(span, r - inner)
    }
    const bare = Math.max(Math.min(roomW, roomH) / 2 - sz * 0.3, 4)
    const goesOut = (sl: PieSlice, i: number) => !dropped.has(i) && s.labels !== 'none' && (outsideWanted || !fitsInside(sl, bare))
    const out = slices.map((sl, i) => ({ sl, i })).filter(({ sl, i }) => goesOut(sl, i))
    const sideOf = (sl: PieSlice) => labelAngle(sl) < Math.PI
    const widest = (rightSide: boolean) => Math.max(0, ...out.filter(({ sl }) => sideOf(sl) === rightSide).map(({ sl }) => Math.max(...outsideLines(sl, sz, nameRoom).map((line) => width(line, sz)))))
    const reach = Math.max(widest(true), widest(false))
    const sideRoom = out.length ? reach + leader + sz * 0.3 : sz * 0.3
    const r = Math.max(Math.min((roomW - 2 * sideRoom) / 2, roomH / 2 - (out.length ? sz * 0.6 : sz * 0.3)), 4)
    const placed: Placed[] = []
    for (const rightSide of [true, false]) {
      const mine = out.filter(({ sl }) => sideOf(sl) === rightSide)
      const items = mine.map(({ sl, i }) => {
        const lines = outsideLines(sl, sz, nameRoom)
        const mid = labelAngle(sl)
        return { slice: i, want: at(cx, cy, mid, r + leader * 0.5).y, height: lines.length * sz * LABEL_LINE, lines, sl }
      })
      const spread = spreadLabels(items, top, bottom, gap)
      if (!spread) return { r, placed, fits: false, out }
      for (const l of spread) {
        const item = items.find((it) => it.slice === l.slice)!
        placed.push({ slice: item.sl, index: l.slice, lines: item.lines, size: sz, right: rightSide, y: l.y, height: l.height, width: Math.max(...item.lines.map((line) => width(line, sz))) })
      }
    }
    return { r, placed, fits: true, out }
  }

  const dropped = new Set<number>()
  let labelSize = size
  let plan = layout(labelSize, dropped)
  while (!plan.fits && labelSize > floor(size) + 1e-9) {
    labelSize = Math.max(floor(size), labelSize - 0.25)
    plan = layout(labelSize, dropped)
  }
  while (!plan.fits) {
    const smallest = plan.out.reduce<{ i: number; value: number } | undefined>((best, { sl, i }) => (!best || sl.value < best.value ? { i, value: sl.value } : best), undefined)
    if (!smallest) break
    dropped.add(smallest.i)
    plan = layout(labelSize, dropped)
  }
  const { r, placed } = plan
  const inner = donut ? r * Math.min(Math.max(s.hole, HOLE_MIN), HOLE_MAX) : 0

  if (!slices.length) {
    const note = fitText(PIE_EMPTY, Math.max(roomW * 0.9, 20), size, floor(size), width, 3)
    note.lines.forEach((line, i) => text({ text: line, x: cx, y: cy + (i - (note.lines.length - 1) / 2) * note.size * LINE + note.size * 0.35, size: note.size, anchor: 'middle', role: { kind: 'stats' } }))
  }

  for (const sl of slices) {
    const outer = arc(cx, cy, r, sl.start, sl.end)
    const points = inner > 0 ? [...outer, ...arc(cx, cy, inner, sl.start, sl.end).reverse()] : slices.length === 1 ? outer : [{ x: cx, y: cy }, ...outer]
    d.polygons.push({ points, fill: sl.color, stroke: '#ffffff', width: slices.length === 1 ? 0.01 : 1 })
  }
  if (inner > 0 && slices.length === 1) d.polygons.push({ points: arc(cx, cy, inner, 0, Math.PI * 2), fill: '#ffffff', stroke: '#ffffff', width: 0.01 })

  const outside = new Set(placed.map((p) => p.index))
  if (s.labels !== 'none')
    slices.forEach((sl, i) => {
      if (outside.has(i) || dropped.has(i)) return
      const mid = (sl.start + sl.end) / 2
      const p = at(cx, cy, mid, slices.length === 1 && !donut ? 0 : donut ? (r + inner) / 2 : r * 0.62)
      text({ text: number(sl), x: p.x, y: p.y + labelSize * 0.35, size: labelSize, anchor: 'middle', color: inkOn(sl.color), role: { kind: 'tick' } })
    })

  const reachOut = r + leader * 0.5
  const laneRank = new Map<Placed, { rank: number; count: number }>()
  for (const rightSide of [true, false]) {
    const side = placed.filter((p) => p.right === rightSide)
    const bendY = (p: Placed) => at(cx, cy, labelAngle(p.slice), reachOut).y
    const pushed = side.filter((p) => Math.abs(p.y - bendY(p)) > 0.5).sort((a, b) => a.y - b.y)
    const up = pushed.filter((p) => p.y < bendY(p))
    const down = pushed.filter((p) => p.y > bendY(p)).reverse()
    ;[...up, ...down].forEach((p, rank) => laneRank.set(p, { rank, count: pushed.length }))
  }
  for (const p of placed) {
    const mid = labelAngle(p.slice)
    const from = at(cx, cy, mid, r)
    const bend = at(cx, cy, mid, reachOut)
    const side = p.right ? 1 : -1
    const endX = cx + side * (r + leader)
    const lane = laneRank.get(p)
    const way = lane ? [{ x: cx + side * (reachOut + (leader * 0.5 * (lane.rank + 1)) / (lane.count + 1)), y: bend.y }, { x: cx + side * (reachOut + (leader * 0.5 * (lane.rank + 1)) / (lane.count + 1)), y: p.y }] : []
    d.polylines.push({ points: [from, bend, ...way, { x: endX, y: p.y }], color: ink, width: 0.75 })
    const tx = endX + side * p.size * 0.3
    const firstBaseline = p.y - p.height / 2 + p.size
    p.lines.forEach((line, k) => {
      const isNumber = k === p.lines.length - 1
      text({ text: line, x: tx, y: firstBaseline + k * p.size * LABEL_LINE, size: p.size, anchor: p.right ? 'start' : 'end', role: isNumber ? { kind: 'tick' } : { kind: 'group', index: p.slice.group } })
    })
  }

  if (inner > 0 && s.total && slices.length) {
    const label = `n = ${tidy(pieN(chart))}`
    const fit = fitText(label, inner * 1.6, size + 2, Math.min(size + 2, MIN_TEXT), (line, sz) => measure(line, sz, font, true), 1)
    text({ text: label, x: cx, y: cy + fit.size * 0.35, size: fit.size, bold: true, anchor: 'middle', role: { kind: 'stats' } })
  }

  if (legendSlices.length) {
    const lx = right + size
    const step = legendSize * 1.6
    const ly0 = Math.max(top, cy - (legendSlices.length * step) / 2)
    legendSlices.forEach((sl, i) => {
      const ly = ly0 + i * step + legendSize * 0.6
      d.rects.push({ x: lx, y: ly - legendSize * 0.45, width: legendSize * 0.9, height: legendSize * 0.9, fill: sl.color })
      text({ text: sl.name, x: lx + legendSize * 1.4, y: ly + legendSize * 0.35, size: legendSize, anchor: 'start', role: { kind: 'group', index: sl.group } })
    })
  }

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : bottom + size * 0.6 + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  return { ...d, plot: { left: cx - r, top: cy - r, width: 2 * r, height: 2 * r, band: 0 }, horizontal: false, crowded: false, columns: [] }
}
