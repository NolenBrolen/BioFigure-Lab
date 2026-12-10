/** Definitions as R's survival and lifelines: Greenwood's variance, log(-log) band, median as the first time at or below 50% (middle of a flat stretch at exactly 50%), log-rank (Mantel–Cox) test. */
import { jStat } from 'jstat'

import { axisShare, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { tint } from './chart-distribution'
import { fitText, groupColor, MIN_TEXT, niceTicks, yLabel, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { formatP } from './chart-stats'
import { XY_DEFAULTS, xySettings } from './chart-xy'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type SurvivalSettings = {
  band: boolean
  censorTicks: boolean
  atRisk: boolean
  percent: boolean
  logRank: boolean
}

export const SURVIVAL_DEFAULTS: SurvivalSettings = { band: false, censorTicks: true, atRisk: false, percent: true, logRank: true }

export const survivalSettings = (chart: Pick<ChartData, 'survival'>): SurvivalSettings => ({ ...SURVIVAL_DEFAULTS, ...chart.survival })

export function survivalStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'yUnit' | 'legend' | 'survival' | 'xy'> {
  const control: [number, number][] = [[12, 1], [15, 1], [18, 1], [18, 1], [21, 1], [24, 0], [27, 1], [30, 1], [33, 1], [41, 1]]
  const treated: [number, number][] = [[20, 1], [26, 1], [32, 0], [38, 1], [44, 1], [47, 0], [52, 1], [60, 0], [60, 0], [60, 0]]
  const rows = [...control.map(([t, e]) => [t, e, null]), ...treated.map(([t, e]) => [t, null, e])]
  return {
    groups: [
      { name: 'Days', values: rows.map((r) => r[0] ?? null) },
      { name: 'Untreated', values: rows.map((r) => r[1] ?? null) },
      { name: 'Treated', values: rows.map((r) => r[2] ?? null) },
    ],
    xTitle: 'Days',
    yTitle: 'Percent survival',
    yUnit: '',
    legend: true,
    survival: { ...SURVIVAL_DEFAULTS },
    xy: { ...XY_DEFAULTS },
  }
}

export type Subject = { time: number; died: boolean }

export type SurvivalStep = { time: number; atRisk: number; deaths: number; censored: number; survival: number; lower: number; upper: number }

export type SurvivalCurve = { group: number; name: string; color: string; subjects: Subject[]; steps: SurvivalStep[]; median: number | null }

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function subjectsOf(chart: Pick<ChartData, 'groups'>): Subject[][] {
  const times = chart.groups[0]?.values ?? []
  return chart.groups.slice(1).map((g) =>
    g.values.flatMap((code, row) => {
      const time = times[row]
      return finite(time) && time >= 0 && (code === 0 || code === 1) ? [{ time, died: code === 1 }] : []
    }),
  )
}

export function rowsLeftOut(chart: Pick<ChartData, 'groups'>): number {
  const times = chart.groups[0]?.values ?? []
  const rows = Math.max(0, ...chart.groups.map((g) => g.values.length))
  let left = 0
  for (let row = 0; row < rows; row++) {
    const time = times[row]
    if (finite(time) && time >= 0) continue
    if (chart.groups.slice(1).some((g) => g.values[row] === 0 || g.values[row] === 1)) left++
  }
  return left
}

const Z95 = 1.959963984540054

/**
/** The band is the 95% interval on the log(-log) scale from Greenwood's variance. */
export function kaplanMeier(subjects: readonly Subject[]): SurvivalStep[] {
  const times = [...new Set(subjects.map((s) => s.time))].sort((a, b) => a - b)
  const steps: SurvivalStep[] = []
  let survival = 1
  let greenwood = 0
  for (const time of times) {
    const atRisk = subjects.filter((s) => s.time >= time).length
    const deaths = subjects.filter((s) => s.time === time && s.died).length
    const censored = subjects.filter((s) => s.time === time && !s.died).length
    if (deaths > 0) {
      survival *= 1 - deaths / atRisk
      greenwood = deaths < atRisk ? greenwood + deaths / (atRisk * (atRisk - deaths)) : Infinity
    }
    let lower = survival
    let upper = survival
    if (survival > 0 && survival < 1 && Number.isFinite(greenwood)) {
      const log = Math.log(survival)
      const spread = (Z95 * Math.sqrt(greenwood)) / Math.abs(log)
      const center = Math.log(-log)
      lower = Math.exp(-Math.exp(center + spread))
      upper = Math.exp(-Math.exp(center - spread))
    } else if (survival <= 0) {
      lower = 0
      upper = 0
    }
    steps.push({ time, atRisk, deaths, censored, survival, lower, upper })
  }
  return steps
}

/**
/** The middle of a flat stretch at exactly 50%, as R reports it. */
export function medianSurvival(steps: readonly SurvivalStep[]): number | null {
  const i = steps.findIndex((s) => s.survival <= 0.5 + 1e-12)
  const at = steps[i]
  if (!at) return null
  if (Math.abs(at.survival - 0.5) > 1e-12) return at.time
  const next = steps.slice(i + 1).find((s) => s.deaths > 0)
  return (at.time + (next?.time ?? steps.at(-1)?.time ?? at.time)) / 2
}

export function survivalAt(steps: readonly SurvivalStep[], time: number): number {
  let value = 1
  for (const s of steps) {
    if (s.time > time) break
    value = s.survival
  }
  return value
}

export const atRiskAt = (subjects: readonly Subject[], time: number) => subjects.filter((s) => s.time >= time).length

export function survivalCurves(chart: ChartData): SurvivalCurve[] {
  return subjectsOf(chart).flatMap((subjects, i) => {
    if (subjects.length === 0) return []
    const steps = kaplanMeier(subjects)
    return [{ group: i + 1, name: chart.groups[i + 1]?.name.trim() || `Group ${i + 1}`, color: groupColor(chart, i), subjects, steps, median: medianSurvival(steps) }]
  })
}

export type LogRank = { chi2: number; df: number; p: number }

function solve(a: number[][], b: number[]): number[] | undefined {
  const n = b.length
  const m = a.map((row, i) => [...row, b[i] ?? 0])
  for (let c = 0; c < n; c++) {
    let pivot = c
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]?.[c] ?? 0) > Math.abs(m[pivot]?.[c] ?? 0)) pivot = r
    const top = m[pivot]
    if (!top || Math.abs(top[c] ?? 0) < 1e-12) return undefined
    ;[m[c], m[pivot]] = [top, m[c] ?? top]
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const row = m[r]
      if (!row) continue
      const f = (row[c] ?? 0) / (top[c] ?? 1)
      for (let k = c; k <= n; k++) row[k] = (row[k] ?? 0) - f * (top[k] ?? 0)
    }
  }
  return m.map((row, i) => (row[n] ?? 0) / (row[i] ?? 1))
}

export function logRank(groups: readonly (readonly Subject[])[]): LogRank | undefined {
  const used = groups.filter((g) => g.length > 0)
  const k = used.length
  if (k < 2) return undefined
  const deathTimes = [...new Set(used.flatMap((g) => g.filter((s) => s.died).map((s) => s.time)))].sort((a, b) => a - b)
  if (deathTimes.length === 0) return undefined
  const oMinusE = Array.from({ length: k }, () => 0)
  const v = Array.from({ length: k }, () => Array.from({ length: k }, () => 0))
  for (const t of deathTimes) {
    const n = used.map((g) => g.filter((s) => s.time >= t).length)
    const d = used.map((g) => g.filter((s) => s.time === t && s.died).length)
    const total = n.reduce((a, b) => a + b, 0)
    const dead = d.reduce((a, b) => a + b, 0)
    for (let j = 0; j < k; j++) oMinusE[j] = (oMinusE[j] ?? 0) + (d[j] ?? 0) - (dead * (n[j] ?? 0)) / total
    if (total < 2) continue
    const spread = (dead * (total - dead)) / (total - 1)
    for (let j = 0; j < k; j++)
      for (let l = 0; l < k; l++) {
        const nj = (n[j] ?? 0) / total
        const nl = (n[l] ?? 0) / total
        const row = v[j]
        if (row) row[l] = (row[l] ?? 0) + spread * nj * ((j === l ? 1 : 0) - nl)
      }
  }
  const u = oMinusE.slice(0, k - 1)
  const x = solve(v.slice(0, k - 1).map((row) => row.slice(0, k - 1)), u)
  if (!x) return undefined
  const chi2 = Math.max(0, u.reduce((s, ui, i) => s + ui * (x[i] ?? 0), 0))
  const df = k - 1
  return { chi2, df, p: 1 - jStat.chisquare.cdf(chi2, df) }
}

const fmt = (v: number) => String(Number(v.toPrecision(4)))

export function survivalNote(chart: ChartData, curves = survivalCurves(chart)): string {
  const out = rowsLeftOut(chart)
  const left = out > 0 ? `${out} ${out === 1 ? 'row' : 'rows'} left out: time missing or below 0.` : ''
  if (curves.length === 0) return left
  const medians = `Median survival: ${curves.map((c) => `${c.name} ${c.median === null ? 'undefined' : fmt(c.median)}`).join(', ')}.`
  const lines = [medians]
  if (survivalSettings(chart).logRank && curves.length >= 2) {
    const test = logRank(curves.map((c) => c.subjects))
    lines.push(test ? `Log-rank (Mantel–Cox) test, χ²(${test.df}) = ${test.chi2.toFixed(2)}, ${formatP(test.p)}.` : 'Log-rank test: no deaths to compare.')
  }
  if (left) lines.push(left)
  return lines.join('\n')
}

export type SurvivalAxis = { min: number; max: number; ticks: number[] }

export function survivalAxes(chart: ChartData, xCount = 5, yCount = 4): { x: SurvivalAxis; y: SurvivalAxis } {
  const s = xySettings(chart)
  const times = subjectsOf(chart).flat().map((sub) => sub.time)
  const last = times.length ? Math.max(...times) : 1
  const xAuto = niceTicks(s.xMin ?? 0, s.xMax ?? Math.max(last, 1e-9), xCount)
  const xMin = s.xMin ?? 0
  const xMax = s.xMax ?? xAuto.at(-1) ?? 1
  const top = survivalSettings(chart).percent ? 100 : 1
  const yMin = chart.yMin ?? 0
  const yMax = chart.yMax ?? top
  const span = (min: number, max: number, count: number): SurvivalAxis => {
    if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1] }
    return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9) }
  }
  return { x: span(xMin, xMax, xCount), y: span(yMin, yMax, yCount) }
}

const LINE = 1.2

type Pt = { x: number; y: number }

function stairs(steps: readonly SurvivalStep[], value: (s: SurvivalStep) => number, start = 1): Pt[] {
  const points: Pt[] = [{ x: 0, y: start }]
  let level = start
  for (const s of steps) {
    const next = value(s)
    if (next !== level) {
      points.push({ x: s.time, y: level }, { x: s.time, y: next })
      level = next
    }
  }
  const end = steps.at(-1)?.time ?? 0
  if (end > (points.at(-1)?.x ?? 0)) points.push({ x: end, y: level })
  return points
}

function clipStairs(points: readonly Pt[], lo: number, hi: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (!p) continue
    const next = points[i + 1]
    if (p.x < lo) {
      if (next && next.x > lo) out.push({ x: lo, y: p.y })
      continue
    }
    if (p.x > hi) {
      const prev = points[i - 1]
      if (prev && prev.x < hi) out.push({ x: hi, y: prev.y })
      break
    }
    out.push(p)
  }
  return out
}

export function drawSurvival(chart: ChartData, measure: Measure): ChartDrawing {
  const s = survivalSettings(chart)
  const curves = survivalCurves(chart)
  const scaleY = s.percent ? 100 : 1
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const titleSize = size + 1
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, sz: number) => measure(line, sz, font)
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded' | 'columns'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [] }
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number; color?: string }) => d.texts.push({ size, color: ink, font, ...t })
  const floor = (sz: number) => Math.min(sz, Math.max(MIN_TEXT, sz * 0.7))
  const titleDepth = (fit: { size: number; lines: string[] }) => (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => measure(line, sz, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const note = chart.testNote ? survivalNote(chart, curves) : ''
  const captionText = [chart.caption.trim(), note].filter(Boolean).join('\n')
  const captionLines = captionText ? captionText.split('\n').flatMap((para) => fitText(para, chart.width, captionSize, captionSize, width).lines) : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock
  const tickDepth = chart.tickLabels ? 6 + size * 1.25 : 6
  const riskRow = size * 1.3
  const riskBlock = s.atRisk && curves.length ? size * 0.8 + riskRow * (curves.length + 1) : 0
  const riskGap = s.atRisk ? Math.max(0, ...curves.map((c) => width(String(c.subjects.length), size))) / 2 + 8 : 0
  const riskNames = s.atRisk ? Math.max(0, ...curves.map((c) => width(c.name, size))) + riskGap : 0

  const legend = chart.legend && curves.length > 0
  const legendItemWidth = legend ? Math.max(0, ...curves.map((c) => width(c.name, size))) + size * 2.2 : 0

  const plan = (guess: { w: number; h: number }) => {
    let yCount = 4
    while (yCount > 2 && guess.h / yCount < size * 2.2) yCount--
    let xCount = 6
    const xRoom = (count: number) => {
      const axis = survivalAxes(chart, count, yCount).x
      const format = tickFormatter(axis.ticks, false)
      return Math.max(size, ...axis.ticks.map((t) => width(format(t), size))) * 1.6
    }
    while (xCount > 2 && guess.w / xCount < xRoom(xCount)) xCount--
    const axes = survivalAxes(chart, xCount, yCount)
    const formatX = tickFormatter(axes.x.ticks, false)
    const formatY = tickFormatter(axes.y.ticks, false)
    const yTickWidth = chart.tickLabels ? Math.max(0, ...axes.y.ticks.map((t) => width(formatY(t), size))) : 0
    const xEnds = chart.tickLabels ? axes.x.ticks.map((t) => width(formatX(t), size) / 2) : [0]
    const yFit = fitText(yLabel(chart), Math.max(guess.h, 20), titleSize, floor(titleSize), width, 2)
    const xFit = fitText(chart.xTitle, Math.max(guess.w, 20), titleSize, floor(titleSize), width, 2)
    const right = Math.max(legend ? legendItemWidth + size * 1.2 : size, (xEnds.at(-1) ?? 0) + 2)
    const left = Math.max(titleDepth(yFit) + yTickWidth + 8, (xEnds[0] ?? 0) + 2, riskNames)
    const w = Math.max(chart.width - left - right, 20)
    const h = Math.max(chart.height - top - tickDepth - titleDepth(xFit) - riskBlock - bottomExtra, 20)
    return { axes, formatX, formatY, yFit, xFit, left, w, h }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: layout.w, h: layout.h })
    const settled = Math.abs(next.w - layout.w) < 0.5 && Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { axes, formatX, formatY, yFit, xFit, left, w, h } = layout
  const px = (v: number) => left + axisShare(v, axes.x, false) * w
  const py = (v: number) => top + h - axisShare(v, axes.y, false) * h
  const toScreen = (p: Pt) => ({ x: px(p.x), y: py(p.y * scaleY) })

  const plot = { left, top, w, h }
  d.lines.push(...frameLines(chart.frame, plot, ink))
  d.gridLines.push(...gridLines(chart, plot, axes.y.ticks, (v) => axisShare(v, axes.y, false) * h, false), ...gridLines(chart, plot, axes.x.ticks, (v) => axisShare(v, axes.x, false) * w, true))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of axes.y.ticks) {
    d.lines.push({ x1: left - tick, y1: py(t), x2: left, y2: py(t), color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatY(t), x: left - 6, y: py(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
  }
  for (const t of axes.x.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatX(t), x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }
  yFit.lines.forEach((line, i) => {
    const along = width(line, yFit.size) / 2
    const ly = chart.yTitleAlign === 'left' ? top + h - along : chart.yTitleAlign === 'right' ? top + along : top + h / 2
    text({ text: line, x: yFit.size * (0.9 + i * LINE), y: ly, size: yFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } })
  })
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + tickDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  const lo = axes.x.min
  const hi = axes.x.max
  const yLo = axes.y.min / scaleY
  const yHi = axes.y.max / scaleY
  const held = (p: Pt) => ({ x: p.x, y: Math.min(Math.max(p.y, yLo), yHi) })
  if (s.band)
    for (const c of curves) {
      const fill = tint(c.color, 0.75)
      c.steps.forEach((st, i) => {
        const from = Math.max(st.time, lo)
        const to = Math.min(c.steps[i + 1]?.time ?? st.time, hi)
        if (!(to > from) || st.upper - st.lower <= 0) return
        const a = toScreen(held({ x: from, y: st.upper }))
        const b = toScreen(held({ x: to, y: st.lower }))
        if (b.y - a.y > 0) d.rects.push({ x: a.x, y: a.y, width: b.x - a.x + (to < hi ? 0.3 : 0), height: b.y - a.y, fill })
      })
    }
  const tickHalf = Math.max(size * 0.4, 3)
  for (const c of curves) {
    const points = clipStairs(stairs(c.steps, (st) => st.survival), lo, hi).map(held)
    if (points.length > 1) d.polylines.push({ points: points.map(toScreen), color: c.color, width: 1.5 })
    if (!s.censorTicks) continue
    const censoredAt = [...new Set(c.subjects.filter((sub) => !sub.died).map((sub) => sub.time))]
    for (const time of censoredAt) {
      const value = survivalAt(c.steps, time) * scaleY
      if (time < lo || time > hi || value < axes.y.min || value > axes.y.max) continue
      const x = px(time)
      const y = py(value)
      d.lines.push({ x1: x, y1: y - tickHalf, x2: x, y2: y + tickHalf, color: c.color, width: 1.2 })
    }
  }

  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || ref.value < axes.y.min || ref.value > axes.y.max) return
    const y = py(ref.value)
    d.lines.push({ x1: left, y1: y, x2: left + w, y2: y, color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: [4, 3] } : {}) })
    const name = ref.label.trim()
    if (name) text({ text: name, x: left + w - 2, y: y - 3, size: size - 1, anchor: 'end', role: { kind: 'reference', index: i } })
  })

  const riskTop = top + h + tickDepth + titleDepth(xFit)
  if (riskBlock) {
    text({ text: 'Number at risk', x: left - riskNames, y: riskTop + size * 0.8 + size, anchor: 'start', bold: true, role: { kind: 'stats' } })
    curves.forEach((c, i) => {
      const y = riskTop + size * 0.8 + riskRow * (i + 1) + size
      text({ text: c.name, x: left - riskGap, y, anchor: 'end', color: c.color, role: { kind: 'group', index: c.group } })
      for (const t of axes.x.ticks) text({ text: String(atRiskAt(c.subjects, t)), x: px(t), y, anchor: 'middle', role: { kind: 'tick' } })
    })
  }

  if (legend) {
    const sideX = left + w + size * 1.2
    curves.forEach((c, i) => {
      const ly = top + size * 0.6 + i * size * 1.6
      d.lines.push({ x1: sideX, y1: ly, x2: sideX + size * 1.5, y2: ly, color: c.color, width: 1.5 })
      text({ text: c.name, x: sideX + size * 2.2, y: ly + size * 0.35, anchor: 'start', role: { kind: 'group', index: c.group } })
    })
  }

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : riskTop + riskBlock + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  const captionCount = chart.caption.trim() ? chart.caption.trim().split('\n').flatMap((para) => fitText(para, chart.width, captionSize, captionSize, width).lines).length : 0
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: i < captionCount ? { kind: 'caption' } : { kind: 'stats' } }))

  return { ...d, plot: { left, top, width: w, height: h, band: 0 }, horizontal: false, crowded: false, columns: [] }
}
