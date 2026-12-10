import type { ChartGroup } from './chart-model'

export type ChartFrame = 'open' | 'box' | 'none'
export type GridStyle = 'solid' | 'dotted' | 'dashed'
export type ReferenceLine = { value: number; style: 'solid' | 'dashed'; label: string }

export type AxisStyle = {
  frame: ChartFrame
  grid: 'none' | 'lines'
  gridStyle: GridStyle
  gridColor: string
  ticks: 'out' | 'in'
  yScale: 'linear' | 'log'
  referenceLines: ReferenceLine[]
}

export const GRID_GRAY = '#d4d4d4'

export const AXIS_STYLE_DEFAULTS: AxisStyle = {
  frame: 'open',
  grid: 'none',
  gridStyle: 'solid',
  gridColor: GRID_GRAY,
  ticks: 'out',
  yScale: 'linear',
  referenceLines: [],
}

export type ChartLine = { x1: number; y1: number; x2: number; y2: number; color: string; width: number; dash?: number[] }

export const DASHES: Record<GridStyle, number[] | undefined> = { solid: undefined, dotted: [1, 2], dashed: [4, 3] }

export const framePatch = (frame: ChartFrame): Partial<AxisStyle> => (frame === 'box' ? { frame, ticks: 'in' } : { frame })

const exponent = (value: number) => Math.floor(Math.log10(value) + 1e-9)
const clean = (value: number) => Number(value.toPrecision(12))

export function logRange(lo: number, hi: number): { min: number; max: number } {
  const min = 10 ** exponent(lo)
  const top = Math.ceil(Math.log10(hi) - 1e-9)
  return { min: clean(min), max: clean(10 ** Math.max(top, exponent(lo) + 1)) }
}

export function logTicks(min: number, max: number, count = 5): number[] {
  const lo = exponent(min)
  const hi = Math.ceil(Math.log10(max) - 1e-9)
  const decades = hi - lo
  const step = Math.max(1, Math.ceil(decades / Math.max(count, 2)))
  const between = decades <= 2 && count >= 4 ? [1, 2, 5] : [1]
  const ticks: number[] = []
  for (let e = lo; e <= hi; e += step) for (const m of between) ticks.push(clean(m * 10 ** e))
  const inside = ticks.filter((t) => t >= min * (1 - 1e-9) && t <= max * (1 + 1e-9))
  return inside.length >= 2 ? inside : [clean(min), clean(max)]
}

const SUPERSCRIPT: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }
const power = (e: number) => `10${String(e).replace(/./g, (c) => SUPERSCRIPT[c] ?? c)}`

export function tickFormatter(ticks: number[], log: boolean): (value: number) => string {
  const plain = (value: number) => String(Number(value.toPrecision(6)))
  if (!log) return plain
  const exponents = ticks.filter((t) => t > 0).map(exponent)
  const wide = Math.min(...exponents) < -3 || Math.max(...exponents) > 4
  if (!wide) return plain
  return (value) => {
    const e = exponent(value)
    const m = Number((value / 10 ** e).toPrecision(3))
    return m === 1 ? power(e) : `${m}×${power(e)}`
  }
}

export function axisShare(value: number, axis: { min: number; max: number }, log: boolean): number {
  const v = Math.min(Math.max(value, axis.min), axis.max)
  if (!log) return (v - axis.min) / (axis.max - axis.min)
  return (Math.log10(v) - Math.log10(axis.min)) / (Math.log10(axis.max) - Math.log10(axis.min))
}

export const positiveOnly = (groups: ChartGroup[]): ChartGroup[] => {
  const positive = (values: (number | null)[]) => values.map((v) => (v !== null && v > 0 ? v : null))
  return groups.map((g) => ({ ...g, values: positive(g.values), ...(g.sets && { sets: g.sets.map(positive) }) }))
}

export const hiddenOnLog = (chart: { yScale?: AxisStyle['yScale']; groups: ChartGroup[] }): number =>
  chart.yScale === 'log' ? chart.groups.reduce((n, g) => n + g.values.filter((v) => v !== null && Number.isFinite(v) && v <= 0).length, 0) : 0

type Plot = { left: number; top: number; w: number; h: number }

export function frameLines(frame: ChartFrame, p: Plot, color: string): ChartLine[] {
  if (frame === 'none') return []
  const open: ChartLine[] = [
    { x1: p.left, y1: p.top, x2: p.left, y2: p.top + p.h, color, width: 1 },
    { x1: p.left, y1: p.top + p.h, x2: p.left + p.w, y2: p.top + p.h, color, width: 1 },
  ]
  if (frame === 'open') return open
  return [...open, { x1: p.left, y1: p.top, x2: p.left + p.w, y2: p.top, color, width: 1 }, { x1: p.left + p.w, y1: p.top, x2: p.left + p.w, y2: p.top + p.h, color, width: 1 }]
}

export function gridLines(style: AxisStyle, p: Plot, ticks: number[], at: (value: number) => number, horizontal: boolean): ChartLine[] {
  if (style.grid === 'none') return []
  const length = horizontal ? p.w : p.h
  const dash = DASHES[style.gridStyle]
  return ticks.flatMap((t) => {
    const along = at(t)
    if ((style.frame !== 'none' && along < 0.5) || (style.frame === 'box' && along > length - 0.5)) return []
    const line: ChartLine = horizontal
      ? { x1: p.left + along, y1: p.top, x2: p.left + along, y2: p.top + p.h, color: style.gridColor, width: 0.75 }
      : { x1: p.left, y1: p.top + p.h - along, x2: p.left + p.w, y2: p.top + p.h - along, color: style.gridColor, width: 0.75 }
    return [dash ? { ...line, dash } : line]
  })
}
