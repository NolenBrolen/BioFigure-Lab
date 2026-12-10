import { DASHES, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { fitText, groupColor, MIN_TEXT, niceTicks, yLabel, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type RasterSettings = {
  xMin: number | null
  xMax: number | null
  windowFrom: number | null
  windowTo: number | null
  windowColor: string
  tickHeight: number
  tickWidth: number
  colorByRow: boolean
  tickColor: string
}

export const RASTER_DEFAULTS: RasterSettings = {
  xMin: null,
  xMax: null,
  windowFrom: null,
  windowTo: null,
  windowColor: '#dbeafe',
  tickHeight: 0.8,
  tickWidth: 1,
  colorByRow: false,
  tickColor: '#000000',
}

export const rasterSettings = (chart: Pick<ChartData, 'raster'>): RasterSettings => ({ ...RASTER_DEFAULTS, ...chart.raster })

function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export function exampleSpikes(trials = 9, seed = 7): number[][] {
  const random = seeded(seed)
  return Array.from({ length: trials }, () => {
    const times: number[] = []
    for (let t = -0.5; t < 1.5; t += 0.01) {
      const rate = t >= 0.03 && t < 0.5 ? 0.35 : 0.05
      if (random() < rate) times.push(Math.round((t + random() * 0.01) * 1000) / 1000)
    }
    return times
  })
}

export function rasterStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'legend' | 'raster' | 'referenceLines' | 'grid'> {
  const trials = exampleSpikes()
  const rows = Math.max(...trials.map((t) => t.length))
  return {
    groups: trials.map((times, i) => ({ name: `Trial ${i + 1}`, values: Array.from({ length: rows }, (_, r) => times[r] ?? null) })),
    xTitle: 'Time (s)',
    yTitle: 'Trial',
    legend: false,
    grid: 'none',
    referenceLines: [{ value: 0, style: 'dashed', label: 'Light on' }],
    raster: { ...RASTER_DEFAULTS, windowFrom: 0, windowTo: 0.5 },
  }
}

export type RasterRow = { group: number; name: string; color: string; times: number[] }

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function rasterRows(chart: ChartData): RasterRow[] {
  const s = rasterSettings(chart)
  return chart.groups.map((g, group) => ({ group, name: g.name, color: s.colorByRow ? groupColor(chart, group) : s.tickColor, times: g.values.filter(finite) }))
}

export const eventCount = (chart: ChartData): number => rasterRows(chart).reduce((sum, row) => sum + row.times.length, 0)

export type TimeAxis = { min: number; max: number; ticks: number[] }

export function timeAxis(chart: ChartData, count = 5): TimeAxis {
  const s = rasterSettings(chart)
  let lo = Infinity
  let hi = -Infinity
  const see = (v: number) => {
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  for (const row of rasterRows(chart)) for (const t of row.times) see(t)
  if (finite(s.windowFrom) && finite(s.windowTo)) {
    see(s.windowFrom)
    see(s.windowTo)
  }
  for (const ref of chart.referenceLines ?? []) if (finite(ref.value)) see(ref.value)
  if (!Number.isFinite(lo)) {
    lo = 0
    hi = 1
  }
  if (!(hi > lo)) hi = lo + 1
  const auto = niceTicks(s.xMin ?? lo, s.xMax ?? hi, count)
  const min = s.xMin ?? auto[0] ?? 0
  const max = s.xMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1] }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9) }
}

export function rowLabelPlan(rows: number, band: number, chartSize: number): { size: number; step: number } {
  const size = Math.max(MIN_TEXT, Math.min(chartSize, band * 0.85))
  const step = rows > 0 ? Math.max(1, Math.ceil((size * 1.1) / Math.max(band, 1e-6))) : 1
  return { size, step }
}

const LINE = 1.2

export function drawRaster(chart: ChartData, measure: Measure): ChartDrawing {
  const s = rasterSettings(chart)
  const rows = rasterRows(chart)
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const titleSize = size + 1
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, sz: number) => measure(line, sz, font)
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded' | 'columns'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [] }
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number }) => d.texts.push({ size, color: ink, font, ...t })
  const floor = (sz: number) => Math.min(sz, Math.max(MIN_TEXT, sz * 0.7))
  const titleDepth = (fit: { size: number; lines: string[] }) => (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => measure(line, sz, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const refs = (chart.referenceLines ?? []).filter((r) => finite(r.value))
  const refLabels = refs.some((r) => r.label.trim()) ? (size - 1) * 1.3 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0) + refLabels
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock
  const tickDepth = chart.tickLabels ? 6 + size * 1.25 : 6

  const plan = (guess: { w: number; h: number }) => {
    const band = rows.length ? guess.h / rows.length : guess.h
    const labels = rowLabelPlan(rows.length, band, size)
    const nameWidth = chart.tickLabels ? Math.max(0, ...rows.filter((_, i) => i % labels.step === 0).map((r) => width(r.name, labels.size))) : 0
    const labelRoom = (count: number) => {
      const axis = timeAxis(chart, count)
      const format = tickFormatter(axis.ticks, false)
      return Math.max(size, ...axis.ticks.map((t) => width(format(t), size))) * 1.6
    }
    let xCount = 5
    while (xCount > 2 && guess.w / xCount < labelRoom(xCount)) xCount--
    const axis = timeAxis(chart, xCount)
    const formatX = tickFormatter(axis.ticks, false)
    const xEnds = chart.tickLabels ? axis.ticks.map((t) => width(formatX(t), size) / 2) : [0]
    const yFit = fitText(yLabel(chart), Math.max(guess.h, 20), titleSize, floor(titleSize), width, 2)
    const xFit = fitText(chart.xTitle, Math.max(guess.w, 20), titleSize, floor(titleSize), width, 2)
    const left = Math.max(titleDepth(yFit) + nameWidth + 8, (xEnds[0] ?? 0) + 2)
    const right = Math.max(size, (xEnds.at(-1) ?? 0) + 2)
    const w = Math.max(chart.width - left - right, 20)
    const h = Math.max(chart.height - top - tickDepth - titleDepth(xFit) - bottomExtra, 20)
    return { axis, formatX, yFit, xFit, labels, left, w, h }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: layout.w, h: layout.h })
    const settled = Math.abs(next.w - layout.w) < 0.5 && Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { axis, formatX, yFit, xFit, left, w, h } = layout
  const band = rows.length ? h / rows.length : h
  const labels = rowLabelPlan(rows.length, band, size)
  const span = axis.max - axis.min
  const px = (v: number) => left + ((v - axis.min) / span) * w
  const inside = (v: number) => v >= axis.min - Math.abs(span) * 1e-9 && v <= axis.max + Math.abs(span) * 1e-9
  const plot = { left, top, w, h }

  if (finite(s.windowFrom) && finite(s.windowTo)) {
    const a = Math.max(Math.min(s.windowFrom, s.windowTo), axis.min)
    const b = Math.min(Math.max(s.windowFrom, s.windowTo), axis.max)
    if (b > a) d.rects.push({ x: px(a), y: top, width: px(b) - px(a), height: h, fill: s.windowColor })
  }
  d.lines.push(...frameLines(chart.frame, plot, ink))
  d.gridLines.push(...gridLines(chart, plot, axis.ticks, (v) => px(v) - left, true))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of axis.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatX(t), x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }

  if (chart.tickLabels)
    rows.forEach((row, i) => {
      if (i % labels.step !== 0 || !row.name.trim()) return
      text({ text: row.name, x: left - 6, y: top + (i + 0.5) * band + labels.size * 0.35, size: labels.size, anchor: 'end', role: { kind: 'group', index: row.group } })
    })

  yFit.lines.forEach((line, i) => {
    const along = width(line, yFit.size) / 2
    const ly = chart.yTitleAlign === 'left' ? top + h - along : chart.yTitleAlign === 'right' ? top + along : top + h / 2
    text({ text: line, x: yFit.size * (0.9 + i * LINE), y: ly, size: yFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } })
  })
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + tickDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  const half = (band * Math.min(Math.max(s.tickHeight, 0.2), 1)) / 2
  const tickWidth = Math.max(s.tickWidth, 0.25)
  rows.forEach((row, i) => {
    const mid = top + (i + 0.5) * band
    for (const t of row.times) {
      if (!inside(t)) continue
      const x = px(t)
      d.lines.push({ x1: x, y1: mid - half, x2: x, y2: mid + half, color: row.color, width: tickWidth })
    }
  })

  refs.forEach((ref) => {
    if (!inside(ref.value)) return
    const x = px(ref.value)
    d.lines.push({ x1: x, y1: top, x2: x, y2: top + h, color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: DASHES.dashed } : {}) })
  })
  chart.referenceLines.forEach((ref, i) => {
    const name = ref.label.trim()
    if (!name || !finite(ref.value) || !inside(ref.value)) return
    const lw = width(name, size - 1)
    const x = Math.min(Math.max(px(ref.value), lw / 2), chart.width - lw / 2)
    text({ text: name, x, y: top - (size - 1) * 0.45, size: size - 1, anchor: 'middle', role: { kind: 'reference', index: i } })
  })

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : top + h + tickDepth + titleDepth(xFit) + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  return { ...d, plot: { left, top, width: w, height: h, band: 0 }, horizontal: false, crowded: false, columns: [] }
}
