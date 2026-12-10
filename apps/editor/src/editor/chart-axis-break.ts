import { uprightKind, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import { niceTicks } from './chart-model'

export type AxisBreak = { from: number; to: number }

const BREAKABLE = ['bar', 'dots-bars', 'bar-grouped', 'bar-stacked', 'bar-line', 'scatter', 'point', 'dots-spread', 'before-after', 'line', 'slope']
export const allowsBreak = (kind: ChartKind) => BREAKABLE.includes(uprightKind(kind))

export function activeBreak(chart: { kind: ChartKind; yScale?: 'linear' | 'log'; axisBreak?: AxisBreak | null }, axis: { min: number; max: number }): AxisBreak | undefined {
  const brk = chart.axisBreak
  if (!brk || !allowsBreak(chart.kind) || chart.yScale === 'log') return undefined
  const { from, to } = brk
  if (!Number.isFinite(from) || !Number.isFinite(to) || !(axis.min < from && from < to && to < axis.max)) return undefined
  return brk
}

export const orderedBreak = (brk: AxisBreak): AxisBreak => (brk.from > brk.to ? { from: brk.to, to: brk.from } : brk)

export function breakProblem(chart: { kind: ChartKind; yScale?: 'linear' | 'log'; axisBreak?: AxisBreak | null }, axis: { min: number; max: number }): 'log' | 'order' | 'range' | undefined {
  if (!chart.axisBreak || !allowsBreak(chart.kind)) return undefined
  if (chart.yScale === 'log') return 'log'
  if (Number.isFinite(chart.axisBreak.from) && Number.isFinite(chart.axisBreak.to) && chart.axisBreak.from >= chart.axisBreak.to) return 'order'
  return activeBreak(chart, axis) ? undefined : 'range'
}

export type BreakScale = {
  at: (value: number) => number
  ticks: number[]
  gap: { start: number; end: number }
}

export function breakScale(axis: { min: number; max: number }, brk: AxisBreak, length: number, gap: number, count = 5, spacing = 0): BreakScale {
  const lowRange = brk.from - axis.min
  const highRange = axis.max - brk.to
  const usable = Math.max(length - gap, 1)
  const lowShare = Math.min(Math.max(lowRange / (lowRange + highRange), 1 / 3), 2 / 3)
  const lowLen = usable * lowShare
  const highLen = usable - lowLen
  const at = (value: number) => {
    if (value <= brk.from) return ((Math.max(value, axis.min) - axis.min) / lowRange) * lowLen
    if (value >= brk.to) return lowLen + gap + ((Math.min(value, axis.max) - brk.to) / highRange) * highLen
    return lowLen + ((value - brk.from) / (brk.to - brk.from)) * gap
  }
  const partTicks = (min: number, max: number, share: number) => niceTicks(min, max, Math.max(2, Math.round(count * share))).filter((t) => t >= min - 1e-9 && t <= max + 1e-9)
  const ticks: number[] = []
  for (const t of [...partTicks(axis.min, brk.from, lowShare), ...partTicks(brk.to, axis.max, 1 - lowShare)]) {
    const last = ticks.at(-1)
    if (last === undefined || at(t) - at(last) >= spacing - 1e-9) ticks.push(t)
  }
  return { at, ticks, gap: { start: lowLen, end: lowLen + gap } }
}

function round2(value: number, up: boolean): number {
  if (value === 0) return 0
  const step = 10 ** (Math.floor(Math.log10(Math.abs(value))) - 1)
  return Number(((up ? Math.ceil(value / step) : Math.floor(value / step)) * step).toPrecision(12))
}

export function suggestBreak(values: number[], axis: { min: number; max: number }): AxisBreak {
  const range = axis.max - axis.min
  const points = [...new Set([axis.min, ...values.filter((v) => Number.isFinite(v) && v >= axis.min && v <= axis.max)])].sort((a, b) => a - b)
  let best = { low: axis.min, high: axis.min }
  for (let i = 1; i < points.length; i++) {
    const [low, high] = [points[i - 1] ?? axis.min, points[i] ?? axis.min]
    if (high - low > best.high - best.low) best = { low, high }
  }
  const size = best.high - best.low
  if (size >= range * 0.3) {
    const from = round2(best.low + size * 0.1, true)
    const to = round2(best.high - size * 0.15, false)
    if (axis.min < from && from < to && to < axis.max) return { from, to }
  }
  return { from: round2(axis.min + range / 3, false), to: round2(axis.min + (range * 2) / 3, false) }
}
