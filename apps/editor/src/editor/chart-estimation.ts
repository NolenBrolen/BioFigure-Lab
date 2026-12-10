/** Follows DABEST: 5000 resamples with replacement, bias-corrected and accelerated (BCa) interval, acceleration from a jackknife over both groups. */
import { jStat } from 'jstat'

import { axisShare, DASHES, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { bandwidth, beeswarm, densityCurve, tint } from './chart-distribution'
import { DOT_RADIUS, fitText, groupColor, MIN_TEXT, niceTicks, stats, yLabel, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export const RESAMPLES = 5000
export const BOOTSTRAP_SEED = 12345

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

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

export function bcaInterval(sorted: Float64Array | number[], observed: number, jackknife: number[], level = 0.95): { low: number; high: number; bias: number; acceleration: number } {
  const n = sorted.length
  let below = 0
  for (const v of sorted) if (v < observed) below++
  const jm = mean(jackknife)
  let num = 0
  let den = 0
  for (const v of jackknife) {
    num += (jm - v) ** 3
    den += (jm - v) ** 2
  }
  const acceleration = den === 0 ? 0 : num / (6 * den ** 1.5)
  const share = below / n
  const bias = share > 0 && share < 1 ? jStat.normal.inv(share, 0, 1) : 0
  const position = (alpha: number) => {
    const z = jStat.normal.inv(alpha, 0, 1)
    const q = bias + (bias + z) / (1 - acceleration * (bias + z))
    const at = Math.floor(jStat.normal.cdf(q, 0, 1) * n)
    return sorted.at(Math.min(Math.max(at, 0), n - 1)) ?? observed
  }
  return { low: position((1 - level) / 2), high: position(1 - (1 - level) / 2), bias, acceleration }
}

export type MeanDifference = {
  difference: number
  low: number
  high: number
  samples: Float64Array
}

const cache = new Map<string, MeanDifference | undefined>()

export function meanDifference(control: number[], test: number[], resamples = RESAMPLES, seed = BOOTSTRAP_SEED): MeanDifference | undefined {
  if (control.length < 2 || test.length < 2) return undefined
  const key = `${resamples}|${seed}|${control.join(',')}|${test.join(',')}`
  if (cache.has(key)) return cache.get(key)
  const random = seeded(seed)
  const samples = new Float64Array(resamples)
  const resampledMean = (values: number[]) => {
    let sum = 0
    for (let i = 0; i < values.length; i++) sum += values.at(Math.floor(random() * values.length)) ?? 0
    return sum / values.length
  }
  for (let r = 0; r < resamples; r++) {
    const c = resampledMean(control)
    samples[r] = resampledMean(test) - c
  }
  samples.sort()
  const mc = mean(control)
  const mt = mean(test)
  const difference = mt - mc
  const sc = mc * control.length
  const st = mt * test.length
  const jackknife = [...control.map((v) => mt - (sc - v) / (control.length - 1)), ...test.map((v) => (st - v) / (test.length - 1) - mc)]
  const { low, high } = bcaInterval(samples, difference, jackknife)
  const result = { difference, low, high, samples }
  cache.set(key, result)
  if (cache.size > 24) cache.delete(cache.keys().next().value!)
  return result
}

export function estimationStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'yUnit' | 'legend'> {
  const random = seeded(20261206)
  const normals = (n: number, m: number, sd: number) =>
    Array.from({ length: n }, () => Math.round(m + sd * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())))
  return { groups: [{ name: 'Control', values: normals(20, 142, 11) }, { name: 'Drug', values: normals(20, 131, 12) }], xTitle: '', yTitle: 'Systolic pressure', yUnit: 'mmHg', legend: false }
}

const numbersOf = (values: (number | null)[]) => values.filter((v): v is number => v !== null && Number.isFinite(v))

function differences(chart: ChartData) {
  const control = numbersOf(chart.groups[0]?.values ?? [])
  return chart.groups.map((g, i) => {
    const values = numbersOf(g.values)
    return { values, result: i === 0 ? undefined : meanDifference(control, values) }
  })
}

type Axis = { min: number; max: number; ticks: number[] }

function linearAxis(lo: number, hi: number, typedMin: number | null, typedMax: number | null, count: number): Axis {
  if (!(hi > lo)) [lo, hi] = [lo - 1, lo + 1]
  const auto = niceTicks(typedMin ?? lo, typedMax ?? hi, count)
  const min = typedMin ?? auto[0] ?? 0
  const max = typedMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1] }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9) }
}

export function estimationValueAxis(chart: ChartData, count = 5): Axis {
  const groups = differences(chart)
  const spans: number[] = []
  groups.forEach(({ values }) => {
    const s = stats(values)
    if (s) spans.push(...values, s.mean - s.sd, s.mean + s.sd)
  })
  const control = stats(groups[0]?.values ?? [])
  const pair = groups.length === 2 ? groups[1]?.result : undefined
  if (control && pair) spans.push(control.mean + pair.low, control.mean + pair.high)
  spans.push(...(chart.referenceLines ?? []).map((r) => r.value).filter(Number.isFinite))
  const lo = spans.length ? Math.min(...spans) : 0
  const hi = spans.length ? Math.max(...spans) : 1
  return linearAxis(lo, hi, chart.yMin, chart.yMax, count)
}

export function rounded(value: number, width: number): string {
  let digits = width > 0 ? Math.min(6, Math.max(0, 2 - Math.floor(Math.log10(width)))) : 2
  while (digits < 6 && value !== 0 && Number(value.toFixed(digits)) === 0) digits++
  const text = value.toFixed(digits)
  return (Number(text) === 0 ? text.replace(/^-/, '') : text).replace(/^-/, '−')
}

export function estimationNote(chart: ChartData): string | undefined {
  if (chart.groups.length < 2) return 'Needs at least two groups'
  if (!chart.testNote) return undefined
  const groups = differences(chart)
  const name = (i: number) => chart.groups[i]?.name.trim() || `Group ${i + 1}`
  const how = `bias-corrected and accelerated bootstrap, ${RESAMPLES} resamples`
  const tooFew = (i: number) => [0, i].filter((g) => (groups[g]?.values.length ?? 0) < 2).map(name)
  const missing = (i: number) => `${tooFew(i).join(' and ')} ${tooFew(i).length > 1 ? 'need' : 'needs'} at least 2 values`
  const part = (i: number) => {
    const r = groups[i]?.result
    if (!r) return `${name(i)}: ${missing(i)}`
    const w = r.high - r.low
    return `${name(i)} ${rounded(r.difference, w)} [${rounded(r.low, w)}, ${rounded(r.high, w)}]`
  }
  if (groups.length === 2) {
    const r = groups[1]?.result
    const w = r ? r.high - r.low : 0
    return `Mean difference, ${name(1)} minus ${name(0)}, with 95% CI (${how}): ${r ? `${rounded(r.difference, w)} [${rounded(r.low, w)}, ${rounded(r.high, w)}]` : missing(1)}.`
  }
  return `Mean differences from ${name(0)}, with 95% CI (${how}): ${groups.slice(1).map((_, k) => part(k + 1)).join('; ')}.`
}

const LINE = 1.2
const DIFFERENCE_TITLE = 'Mean difference'

export function drawEstimation(chart: ChartData, measure: Measure): ChartDrawing {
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
  const groups = differences(chart)
  const n = chart.groups.length
  const gardner = n <= 2
  const sideAxis = n === 2
  const name = (i: number) => chart.groups[i]?.name ?? ''

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => measure(line, sz, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const noteSize = size - 1
  const note = estimationNote(chart)
  const noteLines = note ? fitText(note, chart.width, noteSize, noteSize, width).lines : []
  const noteBlock = noteLines.length ? noteLines.length * noteSize * 1.35 + noteSize * 0.4 : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + noteBlock + captionBlock
  const tick = chart.ticks === 'in' ? -4 : 4

  const results = groups.flatMap((g) => (g.result ? [g.result] : []))
  const diffLo = Math.min(0, ...results.map((r) => Math.min(r.samples.at(0) ?? r.low, r.low)))
  const diffHi = Math.max(0, ...results.map((r) => Math.max(r.samples.at(-1) ?? r.high, r.high)))
  const controlMean = stats(groups[0]?.values ?? [])?.mean ?? 0

  const plan = (guessH: number) => {
    let count = 5
    const panelH = gardner ? guessH : guessH * 0.55
    while (count > 2 && panelH / count < size * 2.2) count--
    const valueAxis = estimationValueAxis(chart, count)
    const formatValue = tickFormatter(valueAxis.ticks, false)
    const diffAxis: Axis = gardner
      ? { min: valueAxis.min - controlMean, max: valueAxis.max - controlMean, ticks: niceTicks(valueAxis.min - controlMean, valueAxis.max - controlMean, count).filter((t) => t >= valueAxis.min - controlMean - 1e-9 && t <= valueAxis.max - controlMean + 1e-9) }
      : linearAxis(diffLo, diffHi, null, null, Math.max(2, count - 1))
    const formatDiff = tickFormatter(diffAxis.ticks, false)
    const labelWidth = (axis: Axis, format: (v: number) => string) => (chart.tickLabels ? Math.max(0, ...axis.ticks.map((t) => width(format(t), size))) : 0)
    const valueFit = fitText(yLabel(chart), Math.max(panelH, 20), titleSize, floor(titleSize), width, 2)
    const diffFit = fitText(DIFFERENCE_TITLE, Math.max(gardner ? guessH : guessH * 0.4, 20), titleSize, floor(titleSize), width, 2)
    const valueLabels = labelWidth(valueAxis, formatValue)
    const diffLabels = labelWidth(diffAxis, formatDiff)
    const left = gardner ? titleDepth(valueFit) + valueLabels + 8 : Math.max(titleDepth(valueFit) + valueLabels, titleDepth(diffFit) + diffLabels) + 8
    const right = sideAxis ? diffLabels + 8 + titleDepth(diffFit) : size
    const w = Math.max(chart.width - left - right, 20)
    const slots = Math.max(n, 1)
    const slot = sideAxis ? (w * 0.72) / 2 : w / slots
    const names = chart.groups.map((g) => fitText(g.name, slot * 0.95, size, floor(size), width, 2))
    const contrast = gardner && n === 2 ? fitText(`${name(1)} minus ${name(0)}`, w * 0.28, size, floor(size), width, 2) : undefined
    const nameDepth = chart.tickLabels ? Math.max(0, ...[...names, ...(contrast ? [contrast] : [])].map((f) => f.lines.length * f.size * LINE)) + 6 : 4
    const xFit = fitText(chart.xTitle.trim(), w, titleSize, floor(titleSize), width, 2)
    const h = Math.max(chart.height - top - nameDepth - titleDepth(xFit) - bottomExtra, 20)
    return { valueAxis, diffAxis, formatValue, formatDiff, valueFit, diffFit, valueLabels, diffLabels, left, w, h, slot, names, contrast, nameDepth, xFit }
  }
  let layout = plan(chart.height * 0.6)
  for (let round = 0; round < 3; round++) {
    const next = plan(layout.h)
    const settled = Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { valueAxis, diffAxis, formatValue, formatDiff, valueFit, diffFit, diffLabels, left, w, h, slot, names, contrast, nameDepth, xFit } = layout

  const gap = size * 1.2
  const topH = gardner ? h : (h - gap) * 0.58
  const rawW = sideAxis ? w * 0.72 : w
  const raw = { left, top, w: rawW, h: topH }
  const lower = gardner ? { left: left + rawW, top, w: w - rawW, h } : { left, top: top + topH + gap, w, h: h - topH - gap }
  const vy = (v: number) => raw.top + raw.h - axisShare(v, valueAxis, false) * raw.h
  const dy = gardner ? (delta: number) => vy(controlMean + delta) : (delta: number) => lower.top + lower.h - axisShare(delta, diffAxis, false) * lower.h
  const columnX = (i: number) => left + slot * (i + 0.5)

  d.lines.push(...frameLines(chart.frame, raw, ink))
  d.gridLines.push(...gridLines(chart, raw, valueAxis.ticks, (v) => axisShare(v, valueAxis, false) * raw.h, false))
  for (const t of valueAxis.ticks) {
    d.lines.push({ x1: left - tick, y1: vy(t), x2: left, y2: vy(t), color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatValue(t), x: left - 6, y: vy(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
  }
  valueFit.lines.forEach((line, i) => text({ text: line, x: valueFit.size * (0.9 + i * LINE), y: raw.top + raw.h / 2, size: valueFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } }))

  groups.forEach(({ values }, i) => {
    const s = stats(values)
    if (!s) return
    const c = groupColor(chart, i)
    const x = columnX(i) - slot * 0.06
    const offsets = beeswarm(values.map(vy), DOT_RADIUS, Math.max(slot * 0.28 - DOT_RADIUS, 0))
    values.forEach((value, j) => d.dots.push({ x: x + (offsets[j] ?? 0), y: vy(value), r: DOT_RADIUS, fill: c }))
    const sx = columnX(i) + slot * 0.32
    const hole = Math.min(DOT_RADIUS, Math.abs(vy(s.mean - s.sd) - vy(s.mean)))
    if (s.sd > 0) {
      d.lines.push({ x1: sx, y1: vy(s.mean + s.sd), x2: sx, y2: vy(s.mean) - hole, color: ink, width: 1.5 })
      d.lines.push({ x1: sx, y1: vy(s.mean) + hole, x2: sx, y2: vy(s.mean - s.sd), color: ink, width: 1.5 })
    }
  })

  const drawDifference = (x: number, reach: number, r: MeanDifference, color: string, from: number, to: number) => {
    const samples = Array.from(r.samples)
    const bw = bandwidth(samples)
    if (bw > 0) {
      const [first, last] = [samples.at(0) ?? r.low, samples.at(-1) ?? r.high]
      const curve = densityCurve(samples, first, last, 80, bw)
      const tallest = Math.max(...curve.map((p) => p.density))
      const clamp = (y: number) => Math.min(Math.max(y, from), to)
      const points = curve.map((p) => ({ x: x + (p.density / tallest) * reach, y: clamp(dy(p.value)) }))
      d.polygons.push({ points: [{ x, y: clamp(dy(first)) }, ...points, { x, y: clamp(dy(last)) }], fill: tint(color, 0.45), stroke: tint(color, 0.1), width: 0.75 })
    }
    d.lines.push({ x1: x, y1: dy(r.low), x2: x, y2: dy(r.high), color: ink, width: 1.5 })
    d.dots.push({ x, y: dy(r.difference), r: DOT_RADIUS + 0.5, fill: ink })
  }

  if (sideAxis) {
    const ax = left + w
    if (chart.frame !== 'none') d.lines.push({ x1: ax, y1: top, x2: ax, y2: top + h, color: ink, width: 1 })
    for (const t of diffAxis.ticks) {
      d.lines.push({ x1: ax, y1: dy(t), x2: ax + tick, y2: dy(t), color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatDiff(t), x: ax + 6, y: dy(t) + size * 0.35, anchor: 'start', role: { kind: 'tick' } })
    }
    const titleX = ax + (chart.tickLabels ? diffLabels + 8 : 6)
    diffFit.lines.forEach((line, i) => text({ text: line, x: titleX + diffFit.size * (0.9 + i * LINE), y: top + h / 2, size: diffFit.size, anchor: 'middle', rotate: true, role: { kind: 'stats' } }))
    const r = groups[1]?.result
    const test = stats(groups[1]?.values ?? [])
    const guide = tint(ink, 0.55)
    if (groups[0]?.values.length) d.lines.push({ x1: columnX(0) + slot * 0.32, y1: vy(controlMean), x2: ax, y2: vy(controlMean), color: guide, width: 0.75 })
    if (test) d.lines.push({ x1: columnX(1) + slot * 0.32, y1: vy(test.mean), x2: ax, y2: vy(test.mean), color: guide, width: 0.75 })
    if (r) drawDifference(lower.left + lower.w * 0.4, lower.w * 0.45, r, groupColor(chart, 1), top, top + h)
    if (contrast && chart.tickLabels) contrast.lines.forEach((line, k) => text({ text: line, x: lower.left + lower.w * 0.4, y: top + h + 6 + contrast.size * (1 + k * LINE), size: contrast.size, anchor: 'middle', role: { kind: 'stats' } }))
  } else if (!gardner) {
    d.lines.push(...frameLines(chart.frame, lower, ink))
    for (const t of diffAxis.ticks) {
      d.lines.push({ x1: left - tick, y1: dy(t), x2: left, y2: dy(t), color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatDiff(t), x: left - 6, y: dy(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
    }
    diffFit.lines.forEach((line, i) => text({ text: line, x: diffFit.size * (0.9 + i * LINE), y: lower.top + lower.h / 2, size: diffFit.size, anchor: 'middle', rotate: true, role: { kind: 'stats' } }))
    d.lines.push({ x1: left, y1: dy(0), x2: left + w, y2: dy(0), color: tint(ink, 0.55), width: 0.75 })
    groups.forEach(({ result }, i) => {
      if (result) drawDifference(columnX(i), slot * 0.4, result, groupColor(chart, i), lower.top, lower.top + lower.h)
    })
  }

  if (chart.tickLabels)
    names.forEach((fit, i) => {
      if (gardner && i > 1) return
      fit.lines.forEach((line, k) => text({ text: line, x: columnX(i), y: top + h + 6 + fit.size * (1 + k * LINE), size: fit.size, anchor: 'middle', role: { kind: 'group', index: i } }))
    })
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + nameDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || ref.value < valueAxis.min || ref.value > valueAxis.max) return
    d.lines.push({ x1: raw.left, y1: vy(ref.value), x2: raw.left + raw.w, y2: vy(ref.value), color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: DASHES.dashed } : {}) })
    const label = ref.label.trim()
    if (label) text({ text: label, x: raw.left + raw.w - 2, y: vy(ref.value) - 3, size: size - 1, anchor: 'end', role: { kind: 'reference', index: i } })
  })

  const below = top + h + nameDepth + titleDepth(xFit)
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
