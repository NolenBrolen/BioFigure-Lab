import type { ColorScaleId } from '@biofigure-lab/ui/lib/color-scales'
import { isStackedArea, isSurvival, isXy, isXyPreset } from '@biofigure-lab/ui/lib/graph-kinds'

import { axisShare, DASHES, frameLines, gridLines, logRange, logTicks, tickFormatter } from './chart-axis-style'
import { colorBar, colorScale, type ColorScale } from './chart-color-scale'
import { tint } from './chart-distribution'
import { fitFailure, fitNote, fitPoints, type Fit, type FitKind } from './chart-fit'
import { bandShapes, DOT_RADIUS, fitText, groupColor, MIN_TEXT, niceTicks, spreadBounds, stats, yLabel, type ChartData, type ChartDrawing, type ChartText, type DotShape, type Measure, type TextRole } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type XyMarker = { shape: DotShape; filled: boolean }

export type XySettings = {
  xScale: 'linear' | 'log'
  xMin: number | null
  xMax: number | null
  identityLine: boolean
  markers: XyMarker[]
  colorBy: number | null
  scale: ColorScaleId
  min: number | null
  max: number | null
  center: number
  symmetric: boolean
  fit: FitKind
  fitBand: boolean
  fitNote: boolean
  fitGuide: boolean
  replicates: number
  sizeBy: number | null
  sizeMax: number
}

export const DOT_SHAPES: readonly DotShape[] = ['circle', 'square', 'triangle', 'diamond']

export const XY_DEFAULTS: XySettings = {
  xScale: 'linear',
  xMin: null,
  xMax: null,
  identityLine: false,
  markers: [],
  colorBy: null,
  scale: 'viridis',
  min: null,
  max: null,
  center: 0,
  symmetric: true,
  fit: 'none',
  fitBand: false,
  fitNote: true,
  fitGuide: false,
  replicates: 1,
  sizeBy: null,
  sizeMax: 10,
}

export const xySettings = (chart: Pick<ChartData, 'xy'>): XySettings => ({ ...XY_DEFAULTS, ...chart.xy })

export const markerFor = (settings: XySettings, series: number): XyMarker => settings.markers[series] ?? { shape: DOT_SHAPES[series % DOT_SHAPES.length] ?? 'circle', filled: true }

export const replicatesOf = (chart: Pick<ChartData, 'xy'>): number => Math.max(1, Math.floor(xySettings(chart).replicates) || 1)

export function colorColumn(chart: ChartData): number | null {
  const c = xySettings(chart).colorBy
  return c !== null && c >= 1 && c < chart.groups.length && replicatesOf(chart) === 1 ? c : null
}

export function sizeColumn(chart: ChartData): number | null {
  const c = xySettings(chart).sizeBy
  return c !== null && c >= 1 && c < chart.groups.length && replicatesOf(chart) === 1 ? c : null
}

export function seriesBlocks(chart: ChartData): number[][] {
  const colorBy = colorColumn(chart)
  const sizeBy = sizeColumn(chart)
  const columns = chart.groups.flatMap((_, group) => (group === 0 || group === colorBy || group === sizeBy ? [] : [group]))
  const n = replicatesOf(chart)
  if (n === 1) return columns.map((group) => [group])
  return Array.from({ length: Math.ceil(columns.length / n) }, (_, k) => columns.slice(k * n, k * n + n))
}

const seriesIndex = (chart: ChartData, block: number[], k: number) => (replicatesOf(chart) === 1 ? (block[0] ?? 1) - 1 : k)

export function xyStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'legend' | 'xy'> {
  return {
    groups: [
      { name: 'Time (h)', values: [0, 1, 2, 4, 8, 12, 24] },
      { name: 'Control', values: [1.0, 1.4, 2.1, 3.0, 4.2, 4.9, 5.3] },
      { name: 'Drug A', values: [1.0, 1.1, 1.3, 1.8, 2.2, 2.5, 2.6] },
    ],
    xTitle: 'Time (h)',
    yTitle: 'Response',
    legend: true,
    xy: { ...XY_DEFAULTS, markers: [{ shape: 'circle', filled: true }, { shape: 'square', filled: false }] },
  }
}

const X_COLUMN = '#a1a1aa'

export function tableColors(chart: ChartData): string[] {
  if (isXyPreset(chart.kind)) return chart.groups.map(() => X_COLUMN)
  if (isSurvival(chart.kind) || isStackedArea(chart.kind)) return chart.groups.map((_, group) => (group === 0 ? X_COLUMN : groupColor(chart, group - 1)))
  if (!isXy(chart.kind)) return chart.colors
  const colors = chart.groups.map((_, group) => (group === 0 ? X_COLUMN : groupColor(chart, group - 1)))
  seriesBlocks(chart).forEach((block, k) => block.forEach((group) => (colors[group] = groupColor(chart, seriesIndex(chart, block, k)))))
  return colors
}

export const xyColumns = (chart: ChartData): { colorBy: number | null; sizeBy: number | null; replicates: number } | undefined =>
  isXy(chart.kind) ? { colorBy: colorColumn(chart), sizeBy: sizeColumn(chart), replicates: replicatesOf(chart) } : isStackedArea(chart.kind) ? { colorBy: colorColumn(chart), sizeBy: null, replicates: 1 } : undefined

export type XyPoint = { x: number; y: number; row: number; size?: number | null; value?: number | null }
export type XyMean = XyPoint & { low?: number; high?: number }
export type XySeries = {
  group: number
  name: string
  color: string
  marker: XyMarker
  points: XyPoint[]
  means?: XyMean[]
}

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function xySeries(chart: ChartData): XySeries[] {
  const s = xySettings(chart)
  const xs = chart.groups[0]?.values ?? []
  const usable = (x: number, y: number) => (s.xScale !== 'log' || x > 0) && (chart.yScale !== 'log' || y > 0)
  const replicated = replicatesOf(chart) > 1
  return seriesBlocks(chart).map((block, k) => {
    const points: XyPoint[] = []
    const means: XyMean[] = []
    const rows = Math.max(0, ...block.map((group) => chart.groups[group]?.values.length ?? 0))
    for (let row = 0; row < rows; row++) {
      const x = xs[row]
      if (!finite(x)) continue
      const ys = block.map((group) => chart.groups[group]?.values[row]).filter((y): y is number => finite(y) && usable(x, y))
      if (ys.length === 0) continue
      points.push(...ys.map((y) => ({ x, y, row })))
      const st = replicated ? stats(ys) : undefined
      if (st) {
        const bounds = spreadBounds(chart.errorBars, ys, st)
        means.push({ x, y: st.mean, row, ...(bounds && bounds.high !== bounds.low ? bounds : {}) })
      }
    }
    const first = block[0] ?? 1
    const index = seriesIndex(chart, block, k)
    return { group: first, name: chart.groups[first]?.name ?? '', color: groupColor(chart, index), marker: markerFor(s, index), points, ...(replicated ? { means } : {}) }
  })
}

export const plainSeries = (name: string, color: string, points: XyPoint[]): XySeries => ({ group: -1, name, color, marker: { shape: 'circle', filled: true }, points })

const marks = (series: XySeries): XyMean[] => series.means ?? series.points

export function hiddenOnXyLog(chart: ChartData): number {
  const s = xySettings(chart)
  if (s.xScale !== 'log' && chart.yScale !== 'log') return 0
  const xs = chart.groups[0]?.values ?? []
  const columns = new Set(seriesBlocks(chart).flat())
  let hidden = 0
  chart.groups.forEach((g, group) => {
    if (!columns.has(group)) return
    g.values.forEach((y, row) => {
      const x = xs[row]
      if (finite(x) && finite(y) && ((s.xScale === 'log' && x <= 0) || (chart.yScale === 'log' && y <= 0))) hidden++
    })
  })
  return hidden
}

export type XyAxis = { min: number; max: number; ticks: number[]; log: boolean; names?: string[] }

/** The smallest and largest of many values: a loop, as `Math.min(...values)` runs out of stack with hundreds of thousands. */
export function smallest(values: readonly number[]): number {
  let lo = Infinity
  for (const v of values) if (v < lo) lo = v
  return lo
}
export function largest(values: readonly number[]): number {
  let hi = -Infinity
  for (const v of values) if (v > hi) hi = v
  return hi
}

const axisFormatter = (axis: XyAxis): ((value: number) => string) => {
  if (!axis.names) return tickFormatter(axis.ticks, axis.log)
  const names = new Map(axis.ticks.map((t, i) => [t, axis.names?.[i] ?? '']))
  return (value) => names.get(value) ?? ''
}

class Extent {
  lo = Infinity
  hi = -Infinity
  loPositive = Infinity
  hiPositive = -Infinity
  copy(): Extent {
    return Object.assign(new Extent(), this)
  }
  add(v: number) {
    if (v < this.lo) this.lo = v
    if (v > this.hi) this.hi = v
    if (v > 0) {
      if (v < this.loPositive) this.loPositive = v
      if (v > this.hiPositive) this.hiPositive = v
    }
  }
}

function axisFor(values: Extent, typedMin: number | null, typedMax: number | null, log: boolean, count: number): XyAxis {
  if (log) {
    const tMin = typedMin !== null && typedMin > 0 ? typedMin : null
    const tMax = typedMax !== null && typedMax > 0 ? typedMax : null
    const any = values.hiPositive > 0
    const lo = any ? values.loPositive : 1
    const hi = any ? values.hiPositive : 10
    const auto = logRange(tMin ?? lo, tMax ?? hi)
    const min = tMin ?? auto.min
    const max = tMax ?? auto.max
    if (!(max > min)) return { min, max: min * 10, ticks: [min, min * 10], log }
    return { min, max, ticks: logTicks(min, max, count), log }
  }
  const any = values.hi >= values.lo
  let lo = any ? values.lo : 0
  let hi = any ? values.hi : 1
  if (lo >= 0 && lo < hi * 0.3) lo = 0
  if (!(hi > lo)) hi = lo + 1
  const auto = niceTicks(typedMin ?? lo, typedMax ?? hi, count)
  const min = typedMin ?? auto[0] ?? 0
  const max = typedMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1], log }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9), log }
}

const extents = new WeakMap<XyScene, { x: Extent; y: Extent }>()

function dataExtents(scene: XyScene): { x: Extent; y: Extent } {
  const kept = extents.get(scene)
  if (kept) return kept
  const x = new Extent()
  const y = new Extent()
  const yOk = (v: number | undefined): v is number => finite(v) && (!scene.y.log || v > 0)
  for (const sr of scene.series)
    for (const m of marks(sr)) {
      x.add(m.x)
      y.add(m.y)
      if (yOk(m.low)) y.add(m.low)
      if (yOk(m.high)) y.add(m.high)
    }
  for (const e of scene.ellipses ?? [])
    for (const p of e.points) {
      x.add(p.x)
      y.add(p.y)
    }
  const found = { x, y }
  extents.set(scene, found)
  return found
}

export function xyAxes(chart: ChartData, xCount = 5, yCount = 5, scene: XyScene = xyScene(chart)): { x: XyAxis; y: XyAxis } {
  const data = dataExtents(scene)
  const xs = data.x.copy()
  const ys = data.y.copy()
  const yOk = (v: number | undefined): v is number => finite(v) && (!scene.y.log || v > 0)
  for (const g of scene.upright) if (finite(g.value)) xs.add(g.value)
  for (const g of [...scene.across, ...(chart.referenceLines ?? [])]) if (yOk(g.value)) ys.add(g.value)
  for (const v of scene.x.extent ?? []) xs.add(v)
  for (const v of scene.y.extent ?? []) ys.add(v)
  return {
    x: scene.x.named ?? axisFor(xs, scene.x.min, scene.x.max, scene.x.log, xCount),
    y: scene.y.named ?? axisFor(ys, scene.y.min, scene.y.max, scene.y.log, yCount),
  }
}

export function xyColorScale(chart: ChartData): ColorScale | undefined {
  const column = colorColumn(chart)
  if (column === null) return undefined
  const s = xySettings(chart)
  const values = chart.groups[column]?.values ?? []
  const rows = new Set(xySeries(chart).flatMap((series) => series.points.map((p) => p.row)))
  return colorScale({ scale: s.scale, min: s.min, max: s.max, center: s.center, symmetric: s.symmetric }, values.filter((_, row) => rows.has(row)))
}

export function xyFits(chart: ChartData): { series: XySeries; fit: Fit | undefined }[] {
  const kind = xySettings(chart).fit
  if (kind === 'none') return []
  return xySeries(chart).map((series) => ({ series, fit: fitPoints(kind, series.points) }))
}

export function xyFitNotes(chart: ChartData, fits = xyFits(chart)): string[] {
  const s = xySettings(chart)
  if (!s.fitNote) return []
  return fits.map(({ series, fit }) => (fit ? fitNote(series.name, fit) : `${series.name.trim() || 'Series'}: ${fitFailure(s.fit, series.points)}`))
}

export type XySize = {
  top: number
  legend: number[]
  title: string
  column?: number
  maxRadius?: number
}

export function sizeRadius(value: number | null | undefined, top: number, maxRadius: number): number {
  if (!finite(value) || value <= 0 || !(top > 0)) return 0
  return maxRadius * Math.sqrt(Math.min(value, top) / top)
}

export function sizeLegendValues(top: number): number[] {
  if (!(top > 0)) return []
  const steps = niceTicks(0, top, 4).filter((t) => t > top * 1e-9 && t <= top * (1 + 1e-9))
  return steps.length ? steps.slice(-4) : [top]
}

export function sizeScale(values: readonly (number | null | undefined)[], title: string, extra: Pick<XySize, 'column' | 'maxRadius'> = {}): XySize | undefined {
  let top = 0
  for (const v of values) if (finite(v) && v > top) top = v
  if (!(top > 0)) return undefined
  return { top, legend: sizeLegendValues(top), title, ...extra }
}

export type XyGuide = { value: number; label?: string; dashed?: boolean; color?: string; labelBelow?: boolean }

export type XyName = { x: number; y: number; text: string }

export type XyScene = {
  series: XySeries[]
  fits: { series: XySeries; fit: Fit | undefined }[]
  x: { log: boolean; min: number | null; max: number | null; extent?: number[]; named?: XyAxis; tilt?: boolean }
  y: { log: boolean; min: number | null; max: number | null; extent?: number[]; named?: XyAxis }
  across: XyGuide[]
  upright: XyGuide[]
  names: XyName[]
  notes: string[]
  legend: boolean
  thin: boolean
  dot?: number
  identityLine: boolean
  colorBy?: { scale: ColorScale; column: number; title?: string }
  sizeBy?: XySize
  cells?: { x: number; y: number }
  ellipses?: { points: { x: number; y: number }[]; color: string; fill: boolean }[]
}

const scenes = new WeakMap<ChartData, XyScene>()

export function xyScene(chart: ChartData): XyScene {
  const kept = scenes.get(chart)
  if (kept) return kept
  const s = xySettings(chart)
  const series = xySeries(chart)
  const fits = s.fit === 'none' ? [] : series.map((sr) => ({ series: sr, fit: fitPoints(s.fit, sr.points) }))
  const scale = xyColorScale(chart)
  const column = colorColumn(chart)
  const sizeBy = sizeColumn(chart)
  const rows = new Set(series.flatMap((sr) => sr.points.map((p) => p.row)))
  const sizes = sizeBy === null ? undefined : sizeScale((chart.groups[sizeBy]?.values ?? []).filter((_, row) => rows.has(row)), chart.groups[sizeBy]?.name ?? '', { column: sizeBy, maxRadius: Math.max(1, s.sizeMax) })
  const scene: XyScene = {
    series,
    fits,
    x: { log: s.xScale === 'log', min: s.xMin, max: s.xMax },
    y: { log: chart.yScale === 'log', min: chart.yMin, max: chart.yMax },
    across: [],
    upright: [],
    names: [],
    notes: xyFitNotes(chart, fits),
    legend: true,
    thin: false,
    identityLine: s.identityLine,
    ...(scale && column !== null ? { colorBy: { scale, column } } : {}),
    ...(sizes ? { sizeBy: sizes } : {}),
  }
  scenes.set(chart, scene)
  return scene
}

const LINE = 1.2
const CAP = 4

function curveXs(axis: XyAxis, steps = 96): number[] {
  return Array.from({ length: steps + 1 }, (_, k) => (axis.log ? axis.min * (axis.max / axis.min) ** (k / steps) : axis.min + ((axis.max - axis.min) * k) / steps))
}

type Place = { px: (v: number) => number; py: (v: number) => number; axes: { x: XyAxis; y: XyAxis } }

function curveRuns(fit: Fit, { px, py, axes }: Place): { x: number; y: number }[][] {
  const runs: { x: number; y: number }[][] = []
  let run: { x: number; y: number }[] = []
  for (const x of curveXs(axes.x)) {
    const y = fit.predict(x)
    if (Number.isFinite(y) && y >= axes.y.min && y <= axes.y.max && (!axes.y.log || y > 0)) run.push({ x: px(x), y: py(y) })
    else {
      if (run.length > 1) runs.push(run)
      run = []
    }
  }
  if (run.length > 1) runs.push(run)
  return runs
}

function ec50Guide(fit: Fit, { px, py, axes }: Place): { x: number; y: number }[] | undefined {
  if (fit.kind !== 'logistic4') return undefined
  const x = fit.ec50
  const y = fit.predict(x)
  const inside = (v: number, axis: XyAxis) => Number.isFinite(v) && v >= axis.min && v <= axis.max && (!axis.log || v > 0)
  if (!inside(x, axes.x) || !inside(y, axes.y)) return undefined
  return [{ x: px(x), y: py(axes.y.min) }, { x: px(x), y: py(y) }, { x: px(axes.x.min), y: py(y) }]
}

function confidenceBand(fit: Fit, { px, py, axes }: Place): { x: number; y: number }[] | undefined {
  const clamp = (v: number) => Math.min(Math.max(v, axes.y.min), axes.y.max)
  const top: { x: number; y: number }[] = []
  const bottom: { x: number; y: number }[] = []
  for (const x of curveXs(axes.x)) {
    const y = fit.predict(x)
    const half = fit.band(x)
    if (half === undefined || !Number.isFinite(y) || !Number.isFinite(half)) return undefined
    top.push({ x: px(x), y: py(clamp(y + half)) })
    bottom.push({ x: px(x), y: py(clamp(y - half)) })
  }
  return [...top, ...bottom.reverse()]
}

type Box = { x1: number; y1: number; x2: number; y2: number }
const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

function crosses(a: { x: number; y: number }, b: { x: number; y: number }, box: Box): boolean {
  for (let k = 0; k <= 12; k++) {
    const x = a.x + ((b.x - a.x) * k) / 12
    const y = a.y + ((b.y - a.y) * k) / 12
    if (x > box.x1 && x < box.x2 && y > box.y1 && y < box.y2) return true
  }
  return false
}

export type PlacedName = { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end'; box: Box; leader?: { x1: number; y1: number; x2: number; y2: number } }

export function placeNames(names: readonly { x: number; y: number; text: string }[], plot: Box, size: number, width: (text: string) => number, dot = DOT_RADIUS, obstacles: readonly Box[] = []): PlacedName[] {
  const placed: PlacedName[] = []
  const dots: Box[] = names.map((n) => ({ x1: n.x - dot, y1: n.y - dot, x2: n.x + dot, y2: n.y + dot }))
  const height = size * 1.05
  const directions = [
    [1, 0],
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ] as const
  for (const [i, n] of names.entries()) {
    const w = width(n.text)
    let found: PlacedName | undefined
    for (const reach of [dot + 2, dot + size * 1.2, dot + size * 2.4, dot + size * 3.6]) {
      for (const [dx, dy] of directions) {
        const cx = n.x + dx * reach
        const cy = n.y + dy * reach
        const x1 = dx > 0 ? cx : dx < 0 ? cx - w : cx - w / 2
        const y1 = dy > 0 ? cy : dy < 0 ? cy - height : cy - height / 2
        const box = { x1, y1, x2: x1 + w, y2: y1 + height }
        if (box.x1 < plot.x1 || box.x2 > plot.x2 || box.y1 < plot.y1 || box.y2 > plot.y2) continue
        if (placed.some((p) => overlaps(p.box, box) || (p.leader && crosses({ x: p.leader.x1, y: p.leader.y1 }, { x: p.leader.x2, y: p.leader.y2 }, box)))) continue
        if (dots.some((d, j) => j !== i && overlaps(d, box))) continue
        if (obstacles.some((o) => overlaps(o, box))) continue
        const far = reach > dot + 2
        const leader = far ? { x1: n.x + dx * dot, y1: n.y + dy * dot, x2: cx, y2: cy } : undefined
        if (leader && placed.some((p) => crosses({ x: leader.x1, y: leader.y1 }, { x: leader.x2, y: leader.y2 }, p.box))) continue
        found = { text: n.text, x: x1, y: y1 + height * 0.8, anchor: 'start', box, ...(leader ? { leader } : {}) }
        break
      }
      if (found) break
    }
    if (found) placed.push(found)
  }
  return placed
}

export function drawXy(chart: ChartData, measure: Measure, scene: XyScene = xyScene(chart)): ChartDrawing {
  const s = xySettings(chart)
  const series = scene.series
  const scale = scene.colorBy?.scale
  const colorBy = scene.colorBy?.column ?? null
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
  const captionLines = [chart.caption.trim(), ...scene.notes].filter(Boolean).flatMap((part) => fitText(part, chart.width, captionSize, captionSize, width).lines)
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock

  const legend = chart.legend && scene.legend && series.length > 0
  const legendItemWidth = legend ? Math.max(0, ...series.map((sr) => width(sr.name, size))) + size * 1.6 : 0
  const legendBlock = legend ? series.length * size * 1.6 + size * 0.4 : 0

  const sizes = scene.sizeBy
  const maxRadiusFor = (guess: { w: number; h: number }) => sizes?.maxRadius ?? (scene.cells ? Math.max(2, Math.min(guess.w / Math.max(1, scene.cells.x), guess.h / Math.max(1, scene.cells.y)) * 0.45) : DOT_RADIUS * 2)
  const sizeLegendFor = (maxR: number) => {
    if (!sizes) return undefined
    const format = tickFormatter(sizes.legend, false)
    const items = sizes.legend.map((v) => ({ r: sizeRadius(v, sizes.top, maxR), label: format(v) }))
    const titleH = sizes.title ? size * 1.4 : 0
    const rowH = (r: number) => Math.max(2 * r, size * 1.1) + size * 0.35
    const height = titleH + items.reduce((sum, item) => sum + rowH(item.r), 0) + size * 0.6
    const across = Math.max(sizes.title ? width(sizes.title, size) : 0, 2 * maxR + size * 0.6 + Math.max(0, ...items.map((item) => width(item.label, size))))
    return { items, titleH, rowH, height, width: across, maxR }
  }

  const plan = (guess: { w: number; h: number }) => {
    let yCount = 5
    while (yCount > 2 && guess.h / yCount < size * 2.2) yCount--
    const xLabelRoom = (count: number) => {
      const axis = xyAxes(chart, count, yCount, scene).x
      const format = axisFormatter(axis)
      return Math.max(size, ...axis.ticks.map((t) => width(format(t), size))) * 1.6
    }
    let xCount = 5
    while (!scene.x.named && xCount > 2 && guess.w / xCount < xLabelRoom(xCount)) xCount--
    const axes = xyAxes(chart, xCount, yCount, scene)
    const formatX = axisFormatter(axes.x)
    const formatY = axisFormatter(axes.y)
    const yTickWidth = chart.tickLabels ? Math.max(0, ...axes.y.ticks.map((t) => width(formatY(t), size))) : 0
    const xWidths = chart.tickLabels ? axes.x.ticks.map((t) => width(formatX(t), size)) : []
    const slot = guess.w / Math.max(1, axes.x.ticks.length)
    const tilted = Boolean(scene.x.tilt && axes.x.names && xWidths.some((wd) => wd > slot * 0.92))
    const xDepth = !chart.tickLabels ? 6 : tilted ? 8 + Math.max(0, ...xWidths) * Math.SQRT1_2 + size * 0.7 : 6 + size * 1.25
    const xEnds = tilted ? [Math.max(0, (xWidths[0] ?? 0) * Math.SQRT1_2 - slot / 2), 0] : chart.tickLabels ? xWidths.map((wd) => wd / 2) : [0]
    const yFit = fitText(yLabel(chart), Math.max(guess.h, 20), titleSize, floor(titleSize), width, 2)
    const xFit = fitText(chart.xTitle, Math.max(guess.w, 20), titleSize, floor(titleSize), width, 2)
    const maxR = maxRadiusFor(guess)
    const sizeKey = sizeLegendFor(maxR)
    const barTitle = scene.colorBy?.title ?? chart.groups[colorBy ?? 0]?.name ?? ''
    const bar = scale ? colorBar(scale, { height: Math.max(guess.h - legendBlock - (sizeKey?.height ?? 0), 30), size, font, ink, title: barTitle, measure }) : undefined
    const side = Math.max(legendItemWidth, bar?.width ?? 0, sizeKey?.width ?? 0)
    const right = Math.max(side ? side + size * 1.2 : size, (xEnds.at(-1) ?? 0) + 2)
    const left = Math.max(titleDepth(yFit) + yTickWidth + 8, (xEnds[0] ?? 0) + 2)
    const w = Math.max(chart.width - left - right, 20)
    const h = Math.max(chart.height - top - xDepth - titleDepth(xFit) - bottomExtra, 20)
    return { axes, formatX, formatY, yFit, xFit, bar, left, w, h, xDepth, tilted, maxR, sizeKey }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: layout.w, h: layout.h })
    const settled = Math.abs(next.w - layout.w) < 0.5 && Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { axes, formatX, formatY, yFit, xFit, bar, left, w, h, tilted } = layout
  const maxR = maxRadiusFor({ w, h })
  const sizeKey = sizeLegendFor(maxR)
  const tickDepth = layout.xDepth
  const plot = { left, top, w, h }
  const alongX = (v: number) => axisShare(v, axes.x, axes.x.log) * w
  const alongY = (v: number) => axisShare(v, axes.y, axes.y.log) * h
  const px = (v: number) => left + alongX(v)
  const py = (v: number) => top + h - alongY(v)
  const inside = (v: number, axis: XyAxis) => v >= axis.min - Math.abs(axis.min) * 1e-9 - 1e-12 && v <= axis.max + Math.abs(axis.max) * 1e-9 + 1e-12
  const [xLo, xHi, yLo, yHi] = [axes.x.min - Math.abs(axes.x.min) * 1e-9 - 1e-12, axes.x.max + Math.abs(axes.x.max) * 1e-9 + 1e-12, axes.y.min - Math.abs(axes.y.min) * 1e-9 - 1e-12, axes.y.max + Math.abs(axes.y.max) * 1e-9 + 1e-12]

  d.lines.push(...frameLines(chart.frame, plot, ink))
  d.gridLines.push(...gridLines(chart, plot, axes.y.ticks, alongY, false), ...gridLines(chart, plot, axes.x.ticks, alongX, true))
  const tick = chart.ticks === 'in' ? -4 : 4
  let lastY = Infinity
  for (const t of axes.y.ticks) {
    d.lines.push({ x1: left - tick, y1: py(t), x2: left, y2: py(t), color: ink, width: 1 })
    if (!chart.tickLabels) continue
    if (axes.y.names) {
      if (lastY - py(t) < size * 1.05) continue
      lastY = py(t)
    }
    text({ text: formatY(t), x: left - 6, y: py(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
  }
  let lastEnd = -Infinity
  for (const t of axes.x.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    const label = formatX(t)
    const half = width(label, size) / 2
    if (!chart.tickLabels) continue
    if (tilted) {
      if (px(t) - size * 0.9 < lastEnd) continue
      lastEnd = px(t)
      text({ text: label, x: px(t) + size * 0.35, y: top + h + 8 + size * 0.5, anchor: 'end', angle: -45, role: { kind: 'tick' } })
      continue
    }
    if (axes.x.names && px(t) - half < lastEnd + size * 0.3) continue
    lastEnd = px(t) + half
    text({ text: label, x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }

  yFit.lines.forEach((line, i) => {
    const along = width(line, yFit.size) / 2
    const ly = chart.yTitleAlign === 'left' ? top + h - along : chart.yTitleAlign === 'right' ? top + along : top + h / 2
    text({ text: line, x: yFit.size * (0.9 + i * LINE), y: ly, size: yFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } })
  })
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + tickDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  if (scene.identityLine) {
    const lo = Math.max(axes.x.min, axes.y.min)
    const hi = Math.min(axes.x.max, axes.y.max)
    if (hi > lo) {
      const steps = axes.x.log === axes.y.log ? 1 : 48
      const value = (k: number) => (axes.x.log ? lo * (hi / lo) ** (k / steps) : lo + ((hi - lo) * k) / steps)
      const points = Array.from({ length: steps + 1 }, (_, k) => ({ x: px(value(k)), y: py(value(k)) }))
      d.polylines.push({ points, color: ink, width: 1, dash: DASHES.dashed })
    }
  }

  const place: Place = { px, py, axes }
  for (const { series: sr, fit } of scene.fits) {
    if (!fit) continue
    if (s.fitBand) {
      const band = confidenceBand(fit, place)
      if (band) (d.bands ??= []).push({ points: band, fill: tint(sr.color, 0.75) })
    }
    for (const points of curveRuns(fit, place)) d.polylines.push({ points, color: sr.color, width: 1.5 })
    const guide = s.fitGuide ? ec50Guide(fit, place) : undefined
    if (guide) d.polylines.push({ points: guide, color: sr.color, width: 1, dash: DASHES.dashed })
  }

  for (const e of scene.ellipses ?? []) {
    const points = e.points.map((p) => ({ x: Math.min(Math.max(px(p.x), left), left + w), y: Math.min(Math.max(py(p.y), top), top + h) }))
    if (points.length < 3) continue
    if (e.fill) (d.bands ??= []).push({ points, fill: tint(e.color, 0.85) })
    d.polylines.push({ points: [...points, ...points.slice(0, 1)], color: e.color, width: 1.2 })
  }

  const band = chart.kind === 'xy-line' && chart.errorStyle === 'band'
  const clampY = (v: number) => Math.min(Math.max(v, axes.y.min), axes.y.max)
  for (const sr of series) {
    const shown = marks(sr).filter((p) => p.x >= xLo && p.x <= xHi && p.y >= yLo && p.y <= yHi)
    const ordered = chart.kind === 'xy-line' ? [...shown].sort((a, b) => a.x - b.x) : shown
    if (band) {
      const ends = ordered.map((m) => (m.low !== undefined && m.high !== undefined ? { x: px(m.x), low: py(clampY(m.low)), high: py(clampY(m.high)) } : undefined))
      ;(d.bands ??= []).push(...bandShapes(ends, tint(sr.color, 0.75)))
    } else
      for (const m of shown) {
        if (m.low === undefined || m.high === undefined) continue
        const [lo, hi] = [py(clampY(m.low)), py(clampY(m.high))]
        d.lines.push({ x1: px(m.x), y1: hi, x2: px(m.x), y2: lo, color: sr.color, width: 1 })
        for (const end of [hi, lo]) d.lines.push({ x1: px(m.x) - CAP, y1: end, x2: px(m.x) + CAP, y2: end, color: sr.color, width: 1 })
      }
    if (chart.kind === 'xy-line' && ordered.length > 1) d.polylines.push({ points: ordered.map((p) => ({ x: px(p.x), y: py(p.y) })), color: sr.color, width: 1.5 })
    const valueOf = (p: XyPoint) => (p.value !== undefined ? p.value : colorBy === null || colorBy < 0 ? undefined : chart.groups[colorBy]?.values[p.row])
    const sizeOf = (p: XyPoint) => (p.size !== undefined ? p.size : sizes?.column !== undefined ? chart.groups[sizes.column]?.values[p.row] : undefined)
    const radius = (p: XyPoint) => (sizes ? sizeRadius(sizeOf(p), sizes.top, maxR) : (scene.dot ?? DOT_RADIUS))
    const drawn = sizes ? [...shown].sort((a, b) => radius(b) - radius(a)) : shown
    const taken = scene.thin ? new Set<number>() : undefined
    for (const p of drawn) {
      const r = radius(p)
      if (r <= 0) continue
      const x = px(p.x)
      const y = py(p.y)
      if (taken) {
        const key = Math.round(x) * 65536 + Math.round(y)
        if (taken.has(key)) continue
        taken.add(key)
      }
      const color = scale ? scale.color(valueOf(p)) : sr.color
      d.dots.push({ x, y, r, shape: sr.marker.shape, ...(sr.marker.filled ? { fill: color } : { fill: '#ffffff', stroke: color }) })
    }
  }

  for (const g of scene.upright) {
    if (!inside(g.value, axes.x)) continue
    const x = px(g.value)
    d.lines.push({ x1: x, y1: top, x2: x, y2: top + h, color: g.color ?? ink, width: 1, ...(g.dashed ? { dash: DASHES.dashed } : {}) })
    if (g.label) text({ text: g.label, x: x + 3, y: top + size, size: size - 1, anchor: 'start', role: { kind: 'tick' } })
  }
  for (const g of scene.across) {
    if (!inside(g.value, axes.y) || (axes.y.log && g.value <= 0)) continue
    const y = py(g.value)
    d.lines.push({ x1: left, y1: y, x2: left + w, y2: y, color: g.color ?? ink, width: 1, ...(g.dashed ? { dash: DASHES.dashed } : {}) })
    const below = g.labelBelow && y + size + 2 <= top + h
    if (g.label) text({ text: g.label, x: left + w - 2, y: below ? y + size : y - 3, size: size - 1, anchor: 'end', role: { kind: 'tick' } })
  }

  if (scene.names.length) {
    const nameSize = size - 1
    const onPlot = scene.names.filter((n) => inside(n.x, axes.x) && inside(n.y, axes.y)).map((n) => ({ ...n, x: px(n.x), y: py(n.y) }))
    const lineBoxes: Box[] = [
      ...scene.upright.filter((g) => inside(g.value, axes.x)).map((g) => ({ x1: px(g.value) - 1, y1: top, x2: px(g.value) + 1, y2: top + h })),
      ...scene.across.filter((g) => inside(g.value, axes.y) && !(axes.y.log && g.value <= 0)).map((g) => ({ x1: left, y1: py(g.value) - 1, x2: left + w, y2: py(g.value) + 1 })),
    ]
    for (const n of placeNames(onPlot, { x1: left, y1: top, x2: left + w, y2: top + h }, nameSize, (t) => width(t, nameSize), DOT_RADIUS, lineBoxes)) {
      if (n.leader) d.lines.push({ ...n.leader, color: ink, width: 0.6 })
      text({ text: n.text, x: n.x, y: n.y, size: nameSize, anchor: n.anchor, role: { kind: 'tick' } })
    }
  }

  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || !inside(ref.value, axes.y) || (axes.y.log && ref.value <= 0)) return
    const y = py(ref.value)
    d.lines.push({ x1: left, y1: y, x2: left + w, y2: y, color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: DASHES.dashed } : {}) })
    const name = ref.label.trim()
    if (name) text({ text: name, x: left + w - 2, y: y - 3, size: size - 1, anchor: 'end', role: { kind: 'reference', index: i } })
  })

  const sideX = left + w + size * 1.2
  if (legend)
    series.forEach((sr, i) => {
      const ly = top + size * 0.6 + i * size * 1.6
      const color = scale ? ink : sr.color
      d.dots.push({ x: sideX + DOT_RADIUS, y: ly, r: DOT_RADIUS, shape: sr.marker.shape, ...(sr.marker.filled ? { fill: color } : { fill: '#ffffff', stroke: color }) })
      text({ text: sr.name, x: sideX + size * 1.3, y: ly + size * 0.35, anchor: 'start', role: sr.group >= 0 ? { kind: 'group', index: sr.group } : { kind: 'legend' } })
    })
  if (sizes && sizeKey) {
    let y = top + legendBlock
    if (sizes.title) text({ text: sizes.title, x: sideX, y: y + size, anchor: 'start', role: sizes.column !== undefined ? { kind: 'group', index: sizes.column } : { kind: 'tick' } })
    y += sizeKey.titleH
    for (const item of sizeKey.items) {
      const rowH = sizeKey.rowH(item.r)
      const cy = y + rowH / 2
      d.dots.push({ x: sideX + sizeKey.maxR, y: cy, r: item.r, shape: 'circle', fill: tint(ink, 0.55) })
      text({ text: item.label, x: sideX + 2 * sizeKey.maxR + size * 0.6, y: cy + size * 0.35, anchor: 'start', role: { kind: 'tick' } })
      y += rowH
    }
  }
  if (bar) {
    const drawn = bar.draw({ x: sideX, y: top + legendBlock + (sizeKey?.height ?? 0) })
    d.rects.push(...drawn.rects)
    d.lines.push(...drawn.lines)
    d.texts.push(...drawn.texts.map((t): ChartText => (t.rotate && colorBy !== null && colorBy >= 0 ? { ...t, role: { kind: 'group', index: colorBy } satisfies TextRole } : t)))
  }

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
