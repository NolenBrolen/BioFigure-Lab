import { axisShare, DASHES, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { fitText, groupColor, MIN_TEXT, niceTicks, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { XY_DEFAULTS, xySettings } from './chart-xy'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type ForestSettings = {
  measure: 'ratio' | 'difference'
  overall: boolean
  values: boolean
  decimals: number
}

export const FOREST_DEFAULTS: ForestSettings = { measure: 'ratio', overall: true, values: true, decimals: 2 }

export const forestSettings = (chart: Pick<ChartData, 'forest'>): ForestSettings => ({ ...FOREST_DEFAULTS, ...chart.forest })

export const FOREST_COLUMNS = ['Estimate', 'Lower', 'Upper', 'Weight'] as const

export function forestStart(): Pick<ChartData, 'groups' | 'rowNames' | 'xTitle' | 'yTitle' | 'yUnit' | 'legend' | 'forest' | 'xy'> {
  return {
    groups: [
      { name: FOREST_COLUMNS[0], values: [0.72, 0.85, 0.64, 1.05, 0.78, 0.81] },
      { name: FOREST_COLUMNS[1], values: [0.55, 0.62, 0.44, 0.8, 0.6, 0.72] },
      { name: FOREST_COLUMNS[2], values: [0.94, 1.17, 0.93, 1.38, 1.01, 0.91] },
      { name: FOREST_COLUMNS[3], values: [22, 15, 10, 28, 25, null] },
    ],
    rowNames: ['Trial A 2014', 'Trial B 2016', 'Trial C 2018', 'Trial D 2020', 'Trial E 2022', 'Overall'],
    xTitle: 'Hazard ratio (95% CI)',
    yTitle: '',
    yUnit: '',
    legend: false,
    forest: { ...FOREST_DEFAULTS },
    xy: { ...XY_DEFAULTS },
  }
}

export type ForestRow = { row: number; name: string; kind: 'heading' | 'study' | 'overall' | 'skipped'; estimate: number; lower: number; upper: number; weight: number | null }

export const forestSkippedLabel = (log: boolean, row: Pick<ForestRow, 'estimate' | 'lower' | 'upper'>) => (log && [row.estimate, row.lower, row.upper].every(Number.isFinite) ? 'n/a (≤ 0)' : 'n/a')

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function forestRows(chart: ChartData): ForestRow[] {
  const s = forestSettings(chart)
  const [est, lo, hi, wt] = [0, 1, 2, 3].map((c) => chart.groups[c]?.values ?? [])
  const count = Math.max(chart.rowNames?.length ?? 0, ...chart.groups.map((g) => g.values.length))
  const rows: ForestRow[] = []
  for (let r = 0; r < count; r++) {
    const name = chart.rowNames?.[r]?.trim() ?? ''
    const e = est?.[r]
    const a = lo?.[r]
    const b = hi?.[r]
    const w = wt?.[r]
    const drawable = finite(e) && finite(a) && finite(b) && (s.measure !== 'ratio' || (e > 0 && a > 0 && b > 0))
    if (drawable) rows.push({ row: r, name, kind: 'study', estimate: e, lower: Math.min(a, b), upper: Math.max(a, b), weight: finite(w) && w > 0 ? w : null })
    else if (name && (finite(e) || finite(a) || finite(b))) rows.push({ row: r, name, kind: 'skipped', estimate: finite(e) ? e : NaN, lower: finite(a) ? a : NaN, upper: finite(b) ? b : NaN, weight: null })
    else if (name) rows.push({ row: r, name, kind: 'heading', estimate: NaN, lower: NaN, upper: NaN, weight: null })
  }
  if (s.overall) {
    const last = rows.findLastIndex((row) => row.kind === 'study')
    const at = rows[last]
    if (at) rows[last] = { ...at, kind: 'overall' }
  }
  return rows
}

export function hiddenOnForestLog(chart: ChartData): number {
  if (forestSettings(chart).measure !== 'ratio') return 0
  const [est, lo, hi] = [0, 1, 2].map((c) => chart.groups[c]?.values ?? [])
  let hidden = 0
  for (let r = 0; r < (est?.length ?? 0); r++) {
    const v = [est?.[r], lo?.[r], hi?.[r]]
    if (v.every(finite) && v.some((x) => (x ?? 0) <= 0)) hidden++
  }
  return hidden
}

const RATIO_TICKS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 4, 5, 10, 20, 50, 100]

export type ForestAxis = { min: number; max: number; ticks: number[]; log: boolean; noEffect: number }

export function forestAxis(chart: ChartData, count = 5): ForestAxis {
  const s = forestSettings(chart)
  const xy = xySettings(chart)
  const rows = forestRows(chart).filter((r) => r.kind === 'study' || r.kind === 'overall')
  const log = s.measure === 'ratio'
  const noEffect = log ? 1 : 0
  const lo = Math.min(noEffect, ...rows.map((r) => r.lower))
  const hi = Math.max(noEffect, ...rows.map((r) => r.upper))
  if (log) {
    const typedMin = xy.xMin !== null && xy.xMin > 0 ? xy.xMin : null
    const typedMax = xy.xMax !== null && xy.xMax > 0 ? xy.xMax : null
    const pad = (Math.log10(hi) - Math.log10(lo)) * 0.08 || 0.1
    const min = typedMin ?? [...RATIO_TICKS].reverse().find((t) => Math.log10(t) <= Math.log10(lo) - pad * 0.5) ?? lo / 2
    const max = typedMax ?? RATIO_TICKS.find((t) => Math.log10(t) >= Math.log10(hi) + pad * 0.5) ?? hi * 2
    if (!(max > min)) return { min, max: min * 10, ticks: [min, min * 10], log, noEffect }
    let ticks = RATIO_TICKS.filter((t) => t >= min * (1 - 1e-9) && t <= max * (1 + 1e-9))
    while (ticks.length > Math.max(count, 3)) {
      const one = ticks.indexOf(1)
      ticks = ticks.filter((_, i) => (one < 0 ? i % 2 === 0 : (i - one) % 2 === 0))
    }
    if (ticks.length < 2) ticks = [min, max]
    return { min, max, ticks, log, noEffect }
  }
  const auto = niceTicks(xy.xMin ?? lo, xy.xMax ?? hi, count)
  const min = xy.xMin ?? auto[0] ?? 0
  const max = xy.xMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1], log, noEffect }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9), log, noEffect }
}

export const forestLabel = (row: ForestRow, decimals: number) => `${row.estimate.toFixed(decimals)} [${row.lower.toFixed(decimals)}, ${row.upper.toFixed(decimals)}]`

const LINE = 1.2

export function drawForest(chart: ChartData, measure: Measure): ChartDrawing {
  const s = forestSettings(chart)
  const rows = forestRows(chart)
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const titleSize = size + 1
  const headSize = size + 3
  const ink = chart.axisColor
  const studyColor = groupColor(chart, 0)
  const overallColor = groupColor(chart, 1)
  const width = (line: string, sz: number, bold?: boolean) => measure(line, sz, font, bold)
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded' | 'columns'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [] }
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number; color?: string }) => d.texts.push({ size, color: ink, font, ...t })
  const floor = (sz: number) => Math.min(sz, Math.max(MIN_TEXT, sz * 0.7))
  const titleDepth = (fit: { size: number; lines: string[] }) => (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => width(line, sz, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? chart.caption.trim().split('\n').flatMap((para) => fitText(para, chart.width, captionSize, captionSize, width).lines) : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.6 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock
  const tickDepth = chart.tickLabels ? 6 + size * 1.25 : 6

  const nameRoom = chart.width * 0.33
  const axisIsLog = s.measure === 'ratio'
  const plainName = (r: ForestRow) => r.kind === 'study' || r.kind === 'skipped'
  const widestName = Math.max(0, ...rows.map((r) => width(r.name, size, !plainName(r))))
  const nameSize = Math.max(Math.min(size, (size * nameRoom) / Math.max(widestName, 1e-6)), floor(size))
  const indent = rows.some((r) => r.kind === 'heading') ? size * 0.8 : 0
  const nameX = (r: ForestRow) => (plainName(r) ? indent : 0)
  const left = rows.some((r) => r.name) ? Math.max(0, ...rows.map((r) => nameX(r) + width(r.name, nameSize, !plainName(r)))) + 10 : 4
  const labels = s.values ? rows.map((r) => (r.kind === 'heading' ? '' : r.kind === 'skipped' ? forestSkippedLabel(axisIsLog, r) : forestLabel(r, s.decimals))) : []
  const right = s.values ? Math.max(0, ...labels.map((l, i) => width(l, nameSize, rows[i]?.kind === 'overall'))) + 12 : size * 0.6
  const w = Math.max(chart.width - left - right, 20)
  const xFit = fitText(chart.xTitle, Math.max(w, 20), titleSize, floor(titleSize), width, 2)
  const h = Math.max(chart.height - top - tickDepth - titleDepth(xFit) - bottomExtra, 20)
  let count = 5
  const tickRoom = (n: number) => {
    const a = forestAxis(chart, n)
    const f = tickFormatter(a.ticks, false)
    return Math.max(size, ...a.ticks.map((t) => width(f(t), size))) * 1.6
  }
  while (count > 2 && w / count < tickRoom(count)) count--
  const axis = forestAxis(chart, count)
  const format = tickFormatter(axis.ticks, false)
  const px = (v: number) => left + axisShare(v, axis, axis.log) * w
  const inside = (v: number) => v >= axis.min * (1 - 1e-9) - 1e-12 && v <= axis.max * (1 + 1e-9) + 1e-12

  const plot = { left, top, w, h }
  if (chart.frame === 'box') d.lines.push(...frameLines('box', plot, ink))
  else if (chart.frame === 'open') d.lines.push({ x1: left, y1: top + h, x2: left + w, y2: top + h, color: ink, width: 1 })
  d.gridLines.push(...gridLines(chart, plot, axis.ticks, (v) => axisShare(v, axis, axis.log) * w, true))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of axis.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    if (chart.tickLabels) text({ text: format(t), x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + tickDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  if (inside(axis.noEffect)) d.gridLines.push({ x1: px(axis.noEffect), y1: top, x2: px(axis.noEffect), y2: top + h, color: ink, width: 1, dash: DASHES.dashed })

  const slot = h / Math.max(rows.length, 1)
  const weights = rows.flatMap((r) => (r.kind === 'study' && r.weight !== null ? [r.weight] : []))
  const heaviest = Math.max(0, ...weights)
  const biggest = Math.min(slot * 0.75, size * 1.6)
  const plain = Math.min(slot * 0.5, size * 0.8)
  const clampX = (v: number) => Math.min(Math.max(px(v), left), left + w)
  rows.forEach((r, i) => {
    const y = top + (i + 0.5) * slot
    if (r.name) text({ text: r.name, x: nameX(r), y: y + nameSize * 0.35, size: nameSize, anchor: 'start', bold: !plainName(r), role: { kind: 'tick' } })
    if (r.kind === 'heading') return
    if (r.kind === 'skipped') {
      if (s.values) text({ text: labels[i] ?? '', x: left + w + 12, y: y + nameSize * 0.35, size: nameSize, anchor: 'start', color: '#808080', role: { kind: 'tick' } })
      return
    }
    if (s.values) text({ text: labels[i] ?? '', x: left + w + 12, y: y + nameSize * 0.35, size: nameSize, anchor: 'start', bold: r.kind === 'overall', role: { kind: 'tick' } })
    if (r.kind === 'overall') {
      const half = Math.min(slot * 0.32, size * 0.7)
      d.polygons.push({ points: [{ x: clampX(r.lower), y }, { x: clampX(r.estimate), y: y - half }, { x: clampX(r.upper), y }, { x: clampX(r.estimate), y: y + half }], fill: overallColor, stroke: overallColor, width: 1 })
      return
    }
    const a = clampX(r.lower)
    const b = clampX(r.upper)
    d.lines.push({ x1: a, y1: y, x2: b, y2: y, color: studyColor, width: 1.2 })
    const arrow = Math.min(size * 0.35, slot * 0.25)
    if (r.lower < axis.min) d.polylines.push({ points: [{ x: a + arrow, y: y - arrow }, { x: a, y }, { x: a + arrow, y: y + arrow }], color: studyColor, width: 1.2 })
    if (r.upper > axis.max) d.polylines.push({ points: [{ x: b - arrow, y: y - arrow }, { x: b, y }, { x: b - arrow, y: y + arrow }], color: studyColor, width: 1.2 })
    if (!inside(r.estimate)) return
    const side = r.weight !== null && heaviest > 0 ? Math.max(biggest * Math.sqrt(r.weight / heaviest), 3) : plain
    d.rects.push({ x: px(r.estimate) - side / 2, y: y - side / 2, width: side, height: side, fill: studyColor })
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
