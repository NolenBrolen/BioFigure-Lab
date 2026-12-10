import { colorAt, colorScaleInfo, isTwoSided, type ColorScaleId } from '@biofigure-lab/ui/lib/color-scales'

import { niceTicks, type ChartDrawing, type ChartText, type Measure } from './chart-model'

export { COLOR_SCALES, colorAt, isTwoSided, type ColorScaleId } from '@biofigure-lab/ui/lib/color-scales'

export type ColorScaleSpec = {
  scale: ColorScaleId
  min: number | null
  max: number | null
  center?: number
  symmetric?: boolean
}

export type ColorScale = {
  id: ColorScaleId
  min: number
  max: number
  center?: number
  color: (value: number | null | undefined) => string
  ticks: (count?: number) => number[]
}

export const EMPTY_FILL = '#e4e4e7'

const finite = (values: readonly (number | null | undefined)[]) => values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))

export function colorScale(spec: ColorScaleSpec, values: readonly (number | null | undefined)[], auto?: { min: number; max: number }): ColorScale {
  const numbers = finite(values)
  const twoSided = isTwoSided(spec.scale)
  const center = spec.center ?? 0
  let min = spec.min ?? auto?.min ?? (numbers.length ? Math.min(...numbers) : 0)
  let max = spec.max ?? auto?.max ?? (numbers.length ? Math.max(...numbers) : 1)
  if (min > max) [min, max] = [max, min]
  if (twoSided && spec.symmetric !== false) {
    const reach = Math.max(Math.abs(max - center), Math.abs(min - center)) || 1
    min = center - reach
    max = center + reach
  }
  if (twoSided) {
    min = Math.min(min, center - 1e-9)
    max = Math.max(max, center + 1e-9)
  }
  if (!(max > min)) max = min + 1
  const position = (value: number) => {
    if (!twoSided) return (value - min) / (max - min)
    return value <= center ? 0.5 * ((value - min) / (center - min)) : 0.5 + 0.5 * ((value - center) / (max - center))
  }
  return {
    id: spec.scale,
    min,
    max,
    ...(twoSided ? { center } : {}),
    color: (value) => (typeof value === 'number' && Number.isFinite(value) ? colorAt(spec.scale, position(value)) : EMPTY_FILL),
    ticks: (count = 5) => {
      const ticks = niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9)
      return ticks.length >= 2 ? ticks : [min, max]
    },
  }
}

/** The relative luminance of a color (WCAG), 0 for black to 1 for white. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

export function textColorOn(fill: string): '#000000' | '#ffffff' {
  const l = luminance(fill)
  // Contrast with black is (l + 0.05) / 0.05, with white 1.05 / (l + 0.05).
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#ffffff'
}

export const formatValue = (value: number, decimals: number) => {
  const text = value.toFixed(Math.max(0, Math.min(decimals, 6)))
  return /^-0(\.0+)?$/.test(text) ? text.slice(1) : text
}
const formatTick = (value: number) => String(Number(value.toPrecision(6)))

export type ColorBarStyle = {
  height: number
  size: number
  font: string
  ink: string
  title: string
  measure: Measure
}

const SLICES = 48

export function colorBar(scale: ColorScale, style: ColorBarStyle): { width: number; draw: (at: { x: number; y: number }) => Pick<ChartDrawing, 'rects' | 'lines' | 'texts'> } {
  const { size, height, ink, font, measure } = style
  const strip = Math.max(size * 1.1, 6)
  const count = Math.min(Math.max(Math.floor(height / (size * 2.4)), 2), 6)
  const ticks = scale.ticks(count)
  const labelGap = 5
  const tickWidth = Math.max(0, ...ticks.map((t) => measure(formatTick(t), size, font)))
  const titleSize = size + 1
  const title = style.title.trim()
  const width = strip + labelGap + tickWidth + (title ? 4 + titleSize * 1.3 : 0)
  const draw = (at: { x: number; y: number }) => {
    const rects: ChartDrawing['rects'] = []
    const lines: ChartDrawing['lines'] = []
    const texts: ChartText[] = []
    const y = (value: number) => at.y + height - ((value - scale.min) / (scale.max - scale.min)) * height
    const slice = height / SLICES
    for (let i = 0; i < SLICES; i++) {
      const value = scale.max - ((i + 0.5) / SLICES) * (scale.max - scale.min)
      rects.push({ x: at.x, y: at.y + i * slice, width: strip, height: i === SLICES - 1 ? slice : slice + 0.4, fill: scale.color(value) })
    }
    const x2 = at.x + strip
    for (const [ax, ay, bx, by] of [[at.x, at.y, x2, at.y], [x2, at.y, x2, at.y + height], [x2, at.y + height, at.x, at.y + height], [at.x, at.y + height, at.x, at.y]] as const) lines.push({ x1: ax, y1: ay, x2: bx, y2: by, color: ink, width: 0.5 })
    for (const t of ticks) {
      const ty = y(t)
      lines.push({ x1: x2, y1: ty, x2: x2 + 3, y2: ty, color: ink, width: 0.75 })
      texts.push({ text: formatTick(t), x: x2 + labelGap, y: ty + size * 0.35, size, color: ink, font, anchor: 'start', role: { kind: 'tick' } })
    }
    if (title) texts.push({ text: title, x: x2 + labelGap + tickWidth + 4 + titleSize * 0.75, y: at.y + height / 2, size: titleSize, color: ink, font, anchor: 'middle', rotate: true, role: { kind: 'legend' } })
    return { rects, lines, texts }
  }
  return { width, draw }
}

export { colorScaleInfo }
