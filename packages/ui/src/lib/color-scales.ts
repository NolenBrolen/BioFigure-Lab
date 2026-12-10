
import { MATPLOTLIB_MAPS, type MatplotlibMapId } from './matplotlib-colors'

export type ColorScaleId = MatplotlibMapId | 'grays' | 'blue-red'

export type ColorScaleInfo = {
  id: ColorScaleId
  name: string
  /** Sequential: low to high. Two-sided: a neutral middle at the center value, colors either side. */
  kind: 'sequential' | 'two-sided'
  /** Evenly spaced color stops from the low end (0) to the high end (1). */
  stops: readonly string[]
  hint: string
}

const VIRIDIS: ColorScaleInfo = {
  id: 'viridis',
  name: 'Viridis',
  kind: 'sequential',
  hint: 'Purple to yellow; color-blind safe, reads in grayscale',
  stops: MATPLOTLIB_MAPS.viridis,
}

export const COLOR_SCALES: readonly ColorScaleInfo[] = [
  VIRIDIS,
  { id: 'magma', name: 'Magma', kind: 'sequential', hint: 'Black to pale yellow; color-blind safe', stops: MATPLOTLIB_MAPS.magma },
  { id: 'cividis', name: 'Cividis', kind: 'sequential', hint: 'Blue to yellow; made for color blindness', stops: MATPLOTLIB_MAPS.cividis },
  { id: 'plasma', name: 'Plasma', kind: 'sequential', hint: 'Blue-purple to yellow; color-blind safe', stops: MATPLOTLIB_MAPS.plasma },
  { id: 'inferno', name: 'Inferno', kind: 'sequential', hint: 'Black to pale yellow; color-blind safe', stops: MATPLOTLIB_MAPS.inferno },
  {
    id: 'grays',
    name: 'Grays',
    kind: 'sequential',
    hint: 'White to black, for print in one color',
    stops: ['#f7f7f7', '#d9d9d9', '#bdbdbd', '#969696', '#737373', '#525252', '#252525'],
  },
  {
    id: 'blue-red',
    name: 'Blue–white–red',
    kind: 'two-sided',
    hint: 'Blue below the center, red above; for correlations',
    stops: ['#2166ac', '#4393c3', '#92c5de', '#d1e5f0', '#f7f7f7', '#fddbc7', '#f4a582', '#d6604d', '#b2182b'],
  },
]

/** A scale by id; an unknown id (from a newer figure) falls back to viridis. */
export const colorScaleInfo = (id: ColorScaleId): ColorScaleInfo => COLOR_SCALES.find((s) => s.id === id) ?? VIRIDIS

export const isTwoSided = (id: ColorScaleId) => colorScaleInfo(id).kind === 'two-sided'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (channels: number[]) => '#' + channels.map((v) => Math.round(Math.min(Math.max(v, 0), 255)).toString(16).padStart(2, '0')).join('')

/** The scale's color at `t` (0 is the low end, 1 the high end; outside that it keeps the end color), mixed between the two nearest stops. */
export function colorAt(id: ColorScaleId, t: number): string {
  const stops = colorScaleInfo(id).stops
  const at = (Number.isFinite(t) ? Math.min(Math.max(t, 0), 1) : 0) * (stops.length - 1)
  const lo = Math.floor(at)
  const a = rgb(stops[lo] ?? '#000000')
  const b = rgb(stops[Math.min(lo + 1, stops.length - 1)] ?? '#000000')
  return toHex(a.map((v, k) => v + ((b[k] ?? v) - v) * (at - lo)))
}

/** A CSS gradient of the scale, left (low) to right (high) unless told otherwise, for pictures of it. */
export const scaleGradient = (id: ColorScaleId, direction = 'to right') => `linear-gradient(${direction}, ${colorScaleInfo(id).stops.join(', ')})`
