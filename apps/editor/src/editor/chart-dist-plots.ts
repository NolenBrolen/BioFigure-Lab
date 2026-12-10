import type { ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import { axisShare, DASHES, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { bandwidth, binCounts, binsFor, densityCurve, ecdf, ksTest, tint, type Bins } from './chart-distribution'
import { fitText, groupColor, MIN_TEXT, niceTicks, yLabel, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { formatP } from './chart-stats'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type DistSettings = {
  binWidth: number | null
  typedBinWidth: number | null
  histValues: 'count' | 'percent'
  densityLine: boolean
  histLayout: 'overlay' | 'side'
  ksTest: boolean
  overlap: number
}

export const DIST_DEFAULTS: DistSettings = {
  binWidth: null,
  typedBinWidth: null,
  histValues: 'count',
  densityLine: false,
  histLayout: 'overlay',
  ksTest: true,
  overlap: 0.5,
}

export const distSettings = (chart: Pick<ChartData, 'dist'>): DistSettings => ({ ...DIST_DEFAULTS, ...chart.dist })

/** mulberry32. */
function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function normals(random: () => number, n: number, mean: number, sd: number, digits = 1): number[] {
  return Array.from({ length: n }, () => {
    const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
    return Number((mean + sd * z).toFixed(digits))
  })
}

export function distStart(kind: ChartKind): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'yUnit' | 'legend' | 'dist'> {
  const random = seeded(20261206)
  if (kind === 'raincloud' || kind === 'raincloud-h') {
    const times = (n: number, median: number) => normals(random, n, Math.log(median), 0.22, 4).map((v) => Math.round(Math.exp(v)))
    return { groups: [{ name: 'Rested', values: times(40, 320) }, { name: 'Sleep-deprived', values: times(40, 390) }], xTitle: '', yTitle: 'Reaction time', yUnit: 'ms', legend: false, dist: { ...DIST_DEFAULTS } }
  }
  if (kind === 'ecdf') {
    const amplitudes = (n: number, median: number) => normals(random, n, Math.log(median), 0.45, 4).map((v) => Number(Math.exp(v).toFixed(1)))
    return { groups: [{ name: 'Before', values: amplitudes(120, 18) }, { name: 'After drug', values: amplitudes(120, 23) }], xTitle: '', yTitle: 'Event amplitude', yUnit: 'pA', legend: true, dist: { ...DIST_DEFAULTS } }
  }
  if (kind === 'ridgeline') {
    const days: [string, number, number][] = [['Day 0', 2.0, 0.5], ['Day 3', 2.8, 0.7], ['Day 7', 4.1, 0.8], ['Day 14', 4.6, 0.6]]
    return { groups: days.map(([name, mean, sd]) => ({ name, values: normals(random, 60, mean, sd, 2) })), xTitle: '', yTitle: 'Marker expression', yUnit: 'AU', legend: false, dist: { ...DIST_DEFAULTS } }
  }
  return { groups: [{ name: 'Control', values: normals(random, 100, 120, 22) }, { name: 'Treated', values: normals(random, 100, 150, 26) }], xTitle: '', yTitle: 'Cell area', yUnit: 'µm²', legend: true, dist: { ...DIST_DEFAULTS } }
}

const numbersOf = (values: (number | null)[]) => values.filter((v): v is number => v !== null && Number.isFinite(v))

function groupsWithValues(chart: ChartData): { group: number; name: string; color: string; values: number[] }[] {
  return chart.groups.flatMap((g, group) => {
    const values = numbersOf(g.values)
    return values.length ? [{ group, name: g.name, color: groupColor(chart, group), values }] : []
  })
}

export const histogramBins = (chart: ChartData): Bins => binsFor(groupsWithValues(chart).flatMap((g) => g.values), distSettings(chart).binWidth)

export type DistAxis = { min: number; max: number; ticks: number[] }

function linearAxis(lo: number, hi: number, typedMin: number | null, typedMax: number | null, count: number): DistAxis {
  if (!(hi > lo)) hi = lo + 1
  const auto = niceTicks(typedMin ?? lo, typedMax ?? hi, count)
  const min = typedMin ?? auto[0] ?? 0
  const max = typedMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1] }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9) }
}

export function wholeCountAxis(top: number, count: number): DistAxis {
  const most = Math.max(1, Math.ceil(top - 1e-9))
  let step = 1
  for (let power = 1; Math.ceil(most / step) > Math.max(count, 1); ) {
    const nice = (power - 1) % 3
    step = (nice === 0 ? 2 : nice === 1 ? 5 : 10) * 10 ** Math.floor((power - 1) / 3)
    power++
  }
  const max = Math.ceil(most / step) * step
  return { min: 0, max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step) }
}

export function distValueAxis(chart: ChartData, count = 5): DistAxis {
  const groups = groupsWithValues(chart)
  const values = groups.flatMap((g) => g.values)
  const refs = (chart.referenceLines ?? []).map((r) => r.value).filter(Number.isFinite)
  let lo = values.length ? Math.min(...values) : 0
  let hi = values.length ? Math.max(...values) : 1
  if (chart.kind === 'histogram' && values.length) {
    const bins = histogramBins(chart)
    lo = bins.start
    hi = bins.start + bins.count * bins.width
  }
  if (chart.kind === 'ridgeline' && values.length) {
    const reach = 1.5 * Math.max(0, ...groups.map((g) => bandwidth(g.values)))
    lo = lo >= 0 ? Math.max(lo - reach, 0) : lo - reach
    hi += reach
  }
  if (refs.length) {
    lo = Math.min(lo, ...refs)
    hi = Math.max(hi, ...refs)
  }
  return linearAxis(lo, hi, chart.yMin, chart.yMax, count)
}

const countWord = (chart: ChartData) => (chart.kind === 'ecdf' ? 'Cumulative fraction' : distSettings(chart).histValues === 'percent' ? 'Percent' : 'Count')

function histogramHeights(chart: ChartData, bins: Bins) {
  const percent = distSettings(chart).histValues === 'percent'
  return groupsWithValues(chart).map((g) => {
    const unit = percent ? 100 / g.values.length : 1
    const curveScale = (percent ? 100 : g.values.length) * bins.width
    return { ...g, heights: binCounts(g.values, bins).map((c) => c * unit), curveScale }
  })
}

export function ksNote(chart: ChartData): string | undefined {
  const groups = groupsWithValues(chart)
  if (chart.kind !== 'ecdf' || !distSettings(chart).ksTest || groups.length < 2) return undefined
  const fmt = (v: number) => String(Number(v.toPrecision(3)))
  const pairs = groups.flatMap((a, i) => groups.slice(i + 1).map((b) => ({ a, b, result: ksTest(a.values, b.values)! })))
  const how = (exact: boolean) => (exact ? 'exact' : 'asymptotic')
  const only = pairs.length === 1 ? pairs.at(0) : undefined
  if (only) {
    const { result } = only
    return `Kolmogorov–Smirnov test, D = ${fmt(result.d)}, ${formatP(result.p)} (${how(result.exact)}).`
  }
  const m = pairs.length
  const parts = pairs.map(({ a, b, result }) => `${a.name || `Group ${a.group + 1}`} vs ${b.name || `Group ${b.group + 1}`}: D = ${fmt(result.d)}, ${formatP(Math.min(1, result.p * m))}`)
  return `Kolmogorov–Smirnov tests, Bonferroni-corrected (${how(pairs.every((p) => p.result.exact))}). ${parts.join('; ')}.`
}

const LINE = 1.2

export function drawDistribution(chart: ChartData, measure: Measure): ChartDrawing {
  const s = distSettings(chart)
  const kind = chart.kind
  const ridge = kind === 'ridgeline'
  const groups = groupsWithValues(chart)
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
  const noteSize = size - 1
  const note = ksNote(chart)
  const noteLines = note ? fitText(note, chart.width, noteSize, noteSize, width).lines : []
  const noteBlock = noteLines.length ? noteLines.length * noteSize * 1.35 + noteSize * 0.4 : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + noteBlock + captionBlock
  const tickDepth = chart.tickLabels ? 6 + size * 1.25 : 6

  const legend = chart.legend && !ridge && groups.length > 0
  const legendItemWidth = legend ? Math.max(0, ...groups.map((g) => width(g.name, size))) + size * 1.6 : 0

  const bins = kind === 'histogram' ? histogramBins(chart) : undefined
  const heights = bins ? histogramHeights(chart, bins) : []
  const curveTop = (g: (typeof heights)[number]) => {
    if (!s.densityLine || !bins) return 0
    const reach = 3 * bandwidth(g.values)
    return Math.max(0, ...densityCurve(g.values, bins.start - reach, bins.start + bins.count * bins.width + reach, 96).map((p) => p.density * g.curveScale))
  }
  const countTop = Math.max(0, ...heights.flatMap((g) => [...g.heights, curveTop(g)]))
  const wholeCounts = s.histValues === 'count'
  const countAxisFor = (count: number): DistAxis => (kind === 'ecdf' ? { min: 0, max: 1, ticks: niceTicks(0, 1, count) } : wholeCounts ? wholeCountAxis(countTop, count) : linearAxis(0, countTop || 1, null, null, count))

  const plan = (guess: { w: number; h: number }) => {
    let yCount = 5
    while (yCount > 2 && guess.h / yCount < size * 2.2) yCount--
    const xLabelRoom = (count: number) => {
      const axis = distValueAxis(chart, count)
      const format = tickFormatter(axis.ticks, false)
      return Math.max(size, ...axis.ticks.map((t) => width(format(t), size))) * 1.6
    }
    let xCount = 5
    while (xCount > 2 && guess.w / xCount < xLabelRoom(xCount)) xCount--
    const valueAxis = distValueAxis(chart, xCount)
    const countAxis = countAxisFor(yCount)
    const formatX = tickFormatter(valueAxis.ticks, false)
    const formatY = tickFormatter(countAxis.ticks, false)
    const names = ridge ? chart.groups.map((g) => fitText(g.name, chart.width * 0.3, size, floor(size), width, 2)) : []
    const leftLabelWidth = ridge ? Math.max(0, ...names.map((fit) => Math.max(0, ...fit.lines.map((line) => width(line, fit.size))))) : chart.tickLabels ? Math.max(0, ...countAxis.ticks.map((t) => width(formatY(t), size))) : 0
    const xEnds = chart.tickLabels ? valueAxis.ticks.map((t) => width(formatX(t), size) / 2) : [0]
    const leftTitle = ridge ? chart.xTitle.trim() : chart.xTitle.trim() || countWord(chart)
    const leftFit = fitText(leftTitle, Math.max(guess.h, 20), titleSize, floor(titleSize), width, 2)
    const bottomFit = fitText(yLabel(chart), Math.max(guess.w, 20), titleSize, floor(titleSize), width, 2)
    const right = Math.max(legendItemWidth ? legendItemWidth + size * 1.2 : size, (xEnds.at(-1) ?? 0) + 2)
    const left = Math.max(titleDepth(leftFit) + leftLabelWidth + 8, (xEnds[0] ?? 0) + 2)
    const w = Math.max(chart.width - left - right, 20)
    const h = Math.max(chart.height - top - tickDepth - titleDepth(bottomFit) - bottomExtra, 20)
    return { valueAxis, countAxis, formatX, formatY, names, leftFit, bottomFit, left, w, h }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: layout.w, h: layout.h })
    const settled = Math.abs(next.w - layout.w) < 0.5 && Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { valueAxis, countAxis, formatX, formatY, names, leftFit, bottomFit, left, w, h } = layout
  const plot = { left, top, w, h }
  const alongX = (v: number) => axisShare(v, valueAxis, false) * w
  const alongY = (v: number) => axisShare(v, countAxis, false) * h
  const px = (v: number) => left + Math.min(Math.max(alongX(v), 0), w)
  const py = (v: number) => top + h - Math.min(Math.max(alongY(v), 0), h)

  d.lines.push(...frameLines(chart.frame, plot, ink))
  if (!ridge) d.gridLines.push(...gridLines(chart, plot, countAxis.ticks, alongY, false))
  if (kind !== 'histogram') d.gridLines.push(...gridLines(chart, plot, valueAxis.ticks, alongX, true))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of valueAxis.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatX(t), x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }
  if (!ridge)
    for (const t of countAxis.ticks) {
      d.lines.push({ x1: left - tick, y1: py(t), x2: left, y2: py(t), color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatY(t), x: left - 6, y: py(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
    }

  leftFit.lines.forEach((line, i) => text({ text: line, x: leftFit.size * (0.9 + i * LINE), y: top + h / 2, size: leftFit.size, anchor: 'middle', rotate: true, role: { kind: 'xTitle' } }))
  bottomFit.lines.forEach((line, i) => {
    const along = width(line, bottomFit.size) / 2
    const lx = chart.yTitleAlign === 'left' ? left + along : chart.yTitleAlign === 'right' ? left + w - along : left + w / 2
    text({ text: line, x: lx, y: top + h + tickDepth + bottomFit.size * (0.35 + (i + 1) * LINE), size: bottomFit.size, anchor: 'middle', role: { kind: 'yTitle' } })
  })

  if (bins) drawHistogram()
  if (kind === 'ecdf') drawEcdf()
  if (ridge) drawRidges()

  function drawHistogram() {
    if (!bins) return
    const side = s.histLayout === 'side' && heights.length > 1
    const outlines = !side && heights.length > 1
    const edge = (k: number) => bins.start + k * bins.width
    heights.forEach((g, gi) => {
      if (outlines) {
        const points: { x: number; y: number }[] = [{ x: px(edge(0)), y: py(0) }]
        g.heights.forEach((value, k) => points.push({ x: px(edge(k)), y: py(value) }, { x: px(edge(k + 1)), y: py(value) }))
        points.push({ x: px(edge(bins.count)), y: py(0) })
        d.polylines.push({ points, color: g.color, width: 1.5 })
        return
      }
      g.heights.forEach((value, k) => {
        if (value <= 0) return
        const share = side ? bins.width / heights.length : bins.width
        const from = edge(k) + (side ? gi * share : 0)
        const x1 = px(from)
        const x2 = px(from + share)
        if (x2 - x1 < 0.01) return
        const y = py(value)
        d.polygons.push({ points: [{ x: x1, y: py(0) }, { x: x1, y }, { x: x2, y }, { x: x2, y: py(0) }], fill: tint(g.color, 0.35), stroke: g.color, width: 1 })
      })
    })
    if (s.densityLine)
      for (const g of heights) {
        const bw = bandwidth(g.values)
        if (!(bw > 0)) continue
        const points = densityCurve(g.values, valueAxis.min, valueAxis.max, 96, bw).map((p) => ({ x: px(p.value), y: py(p.density * g.curveScale) }))
        d.polylines.push({ points, color: g.color, width: 1.75 })
      }
  }

  function drawEcdf() {
    for (const g of groups) {
      const steps = ecdf(g.values)
      const points: { x: number; y: number }[] = [{ x: px(valueAxis.min), y: py(0) }]
      let share = 0
      for (const step of steps) {
        points.push({ x: px(step.value), y: py(share) }, { x: px(step.value), y: py(step.share) })
        share = step.share
      }
      points.push({ x: px(valueAxis.max), y: py(1) })
      d.polylines.push({ points, color: g.color, width: 1.5 })
    }
  }

  function drawRidges() {
    const rows = Math.max(chart.groups.length, 1)
    const rise = 1 + 2 * Math.min(Math.max(s.overlap, 0), 1)
    const band = h / (rows - 1 + rise)
    const baseline = (i: number) => top + band * rise + i * band
    const curves = chart.groups.map((group) => {
      const values = numbersOf(group.values)
      const bw = bandwidth(values)
      return { values, bw, curve: bw > 0 ? densityCurve(values, valueAxis.min, valueAxis.max, 120, bw) : [] }
    })
    const tallest = Math.max(0, ...curves.flatMap((c) => c.curve.map((p) => p.density)))
    curves.forEach(({ values, bw, curve }, i) => {
      const color = groupColor(chart, i)
      const y0 = baseline(i)
      if (curve.length && tallest > 0) {
        const points = curve.map((p) => ({ x: px(p.value), y: y0 - (p.density / tallest) * band * rise }))
        d.polygons.push({ points: [{ x: px(valueAxis.min), y: y0 }, ...points, { x: px(valueAxis.max), y: y0 }], fill: tint(color, 0.35), stroke: color, width: 1.25 })
      } else if (values.length && bw === 0) {
        const x = px(values.at(0) ?? 0)
        d.lines.push({ x1: px(valueAxis.min), y1: y0, x2: px(valueAxis.max), y2: y0, color, width: 1.25 }, { x1: x, y1: y0, x2: x, y2: y0 - band * rise, color, width: 1.5 })
      }
      const fit = names[i]
      if (fit && chart.tickLabels) {
        const lineHeight = fit.size * LINE
        fit.lines.forEach((line, k) => text({ text: line, x: left - 6, y: y0 - size * 0.25 - (fit.lines.length - 1 - k) * lineHeight, size: fit.size, anchor: 'end', role: { kind: 'group', index: i } }))
      }
    })
  }

  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || ref.value < valueAxis.min || ref.value > valueAxis.max) return
    const x = px(ref.value)
    d.lines.push({ x1: x, y1: top, x2: x, y2: top + h, color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: DASHES.dashed } : {}) })
    const name = ref.label.trim()
    if (name) text({ text: name, x: x + 3, y: top + size, size: size - 1, anchor: 'start', role: { kind: 'reference', index: i } })
  })

  if (legend) {
    const sideX = left + w + size * 1.2
    groups.forEach((g, i) => {
      const ly = top + size * 0.6 + i * size * 1.6
      if (kind === 'ecdf' || (kind === 'histogram' && s.histLayout === 'overlay' && groups.length > 1)) d.lines.push({ x1: sideX, y1: ly, x2: sideX + size * 0.9, y2: ly, color: g.color, width: 1.75 })
      else {
        const a = size * 0.45
        d.polygons.push({ points: [{ x: sideX, y: ly - a }, { x: sideX + 2 * a, y: ly - a }, { x: sideX + 2 * a, y: ly + a }, { x: sideX, y: ly + a }], fill: tint(g.color, 0.35), stroke: g.color, width: 1 })
      }
      text({ text: g.name, x: sideX + size * 1.3, y: ly + size * 0.35, anchor: 'start', role: { kind: 'group', index: g.group } })
    })
  }

  const below = top + h + tickDepth + titleDepth(bottomFit)
  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : below + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const noteTop = captionTop - (captionLines.length ? captionSize * 0.4 : 0) - noteLines.length * noteSize * 1.35
  noteLines.forEach((line, i) => text({ text: line, x: 0, y: noteTop + noteSize * (1 + i * 1.35), size: noteSize, anchor: 'start', role: { kind: 'stats' } }))
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  return { ...d, plot: { left, top, width: w, height: h, band: 0 }, horizontal: false, crowded: false, columns: [] }
}

