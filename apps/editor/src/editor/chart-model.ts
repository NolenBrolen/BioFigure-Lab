import type { ErrorBars } from '@biofigure-lab/ui/components/graph-panel/GraphPanel'
import { hasXColumn, isDistributionPlot, isEstimation, isForest, isGrouped, isHeatmap, isHorizontal, isPie, isRaster, isSankey, isStacked, isStackedArea, isSurvival, isVenn, isXy, isXyPreset, startsAtZero, uprightKind, usesErrorBars, usesSpread, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'
import { parseNumber as parseTypedNumber } from '@biofigure-lab/i18n'
import { jStat } from 'jstat'

import { activeBreak, breakScale, type AxisBreak } from './chart-axis-break'
import { AXIS_STYLE_DEFAULTS, axisShare, DASHES, frameLines, gridLines, logRange, logTicks, positiveOnly, tickFormatter, type AxisStyle, type ChartLine } from './chart-axis-style'
import { comboOf, comboStart, isCombo, lineChart, lineLabel, type ComboLine } from './chart-combo'
import { beeswarm, boxStats, quantile, tint, violinProfile } from './chart-distribution'
import { cellMiddle, coloredCount, drawGroupBars, groupedCells, groupedSpans, groupedStart, isPercent, stackedStart, subgroupCount, subgroupLabel, testFor, type GroupedSettings } from './chart-grouped'
import { distStart, drawDistribution, type DistSettings } from './chart-dist-plots'
import { drawEstimation, estimationStart } from './chart-estimation'
import { drawHeatmap, heatmapStart, type HeatmapSettings } from './chart-heatmap'
import { drawPie, pieStart, type PieSettings } from './chart-pie'
import { areaStart, drawArea, type AreaSettings } from './chart-area'
import { drawVenn, vennStart, type VennSettings } from './chart-venn'
import { runTest, runTwoWay, stars, type Correction, type StatTest } from './chart-stats'
import { markChartScripts, scriptMeasure, scriptSpans, type ChartTextStyles, type ScriptRun } from './chart-text'
import { bandEdges, bandNames, bandOf, barSlots, byLines, type BarOrder } from './chart-waterfall'
import { drawForest, forestStart, type ForestSettings } from './chart-forest'
import { drawSurvival, survivalStart, type SurvivalSettings } from './chart-survival'
import { drawXy, markerFor, xyStart, type XySettings } from './chart-xy'
import { chartScene, presetStart } from './chart-xy-presets'
import type { BlandAltmanSettings } from './chart-bland-altman'
import type { DotPlotSettings } from './chart-dot-plot'
import type { EllipseSettings } from './chart-group-ellipses'
import type { ManhattanSettings } from './chart-manhattan'
import type { VolcanoSettings } from './chart-volcano'
import { drawRaster, rasterStart, type RasterSettings } from './chart-raster'
import { drawSankey, sankeyStart, type SankeySettings } from './chart-sankey'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'
import { mmToPx, PAGE_MARGIN_MM } from './units'

export type { ChartKind, ErrorBars, StatTest }
export type TextAlign = 'left' | 'center' | 'right'

export type ChartGroup = {
  name: string
  values: (number | null)[]
  nameStyles?: ScriptRun[]
  line?: (number | null)[]
  sets?: (number | null)[][]
}

export type ChartData = AxisStyle & {
  kind: ChartKind
  errorBars: ErrorBars
  groups: ChartGroup[]
  width: number
  height: number
  xTitle: string
  yTitle: string
  yUnit: string
  yMin: number | null
  yMax: number | null
  tickLabels: boolean
  legend: boolean
  colors: string[]
  colorGradient?: string[]
  fontFamily: string
  fontSize: number
  axisColor: string
  title: string
  titlePosition: 'top' | 'bottom'
  titleAlign: TextAlign
  yTitleAlign: TextAlign
  caption: string
  captionAlign: TextAlign
  errorInside: boolean
  errorStyle?: ErrorStyle
  barWidth: number
  test: StatTest
  showNs: boolean
  testNote: boolean
  welch: boolean
  correction?: Correction
  testValue: number
  effectSize: boolean
  coloredBrackets: boolean
  source?: { id: string; name: string; importedAt: number }
  grown?: { height: number; top: number; grownTop: number }
  rowNames?: string[]
  heatmap?: HeatmapSettings
  xy?: XySettings
  volcano?: VolcanoSettings
  manhattan?: ManhattanSettings
  blandAltman?: BlandAltmanSettings
  survival?: SurvivalSettings
  forest?: ForestSettings
  pie?: PieSettings
  area?: AreaSettings
  xAside?: ChartGroup
  venn?: VennSettings
  raster?: RasterSettings
  toNames?: string[]
  sankey?: SankeySettings
  dotPlot?: DotPlotSettings
  ellipses?: EllipseSettings
  textStyles?: ChartTextStyles
  combo?: ComboLine
  subgroups?: string[]
  grouped?: Partial<GroupedSettings>
  sortBars?: BarOrder
  lineColors?: boolean
  axisBreak?: AxisBreak | null
  breakKept?: AxisBreak
  dist?: DistSettings
}

export type ErrorStyle = 'bars' | 'band'

export const canBand = (kind: ChartKind): boolean => kind === 'line' || kind === 'xy-line'

/** Okabe-Ito: colors most people with color blindness can still tell apart. */
export const COLOR_BLIND_SAFE = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00', '#F0E442', '#000000']

export const DEFAULT_CHART_SIZE = { width: 320, height: 240 }

export function chartSizeForPage(page: { width: number; height: number }, emptyPage = true): { width: number; height: number } {
  const margin = mmToPx(PAGE_MARGIN_MM)
  const area = { width: Math.max(page.width - 2 * margin, page.width / 2), height: Math.max(page.height - 2 * margin, page.height / 2) }
  if (emptyPage) return area
  const width = Math.min(DEFAULT_CHART_SIZE.width, page.width / 2)
  return { width, height: (width * area.height) / area.width }
}

export function createChart(kind: ChartKind, errorBars: ErrorBars, size = DEFAULT_CHART_SIZE, title = 'Chart'): ChartData {
  return {
    kind,
    errorBars,
    groups: [
      { name: 'Control', values: [1.0, 1.2, 0.9, 1.1] },
      { name: 'Drug A', values: [2.1, 2.5, 1.8, 2.3] },
      { name: 'Drug B', values: [1.6, 1.4, 1.9, 1.7] },
    ],
    width: Math.max(size.width, 120),
    height: Math.max(size.height, 90),
    xTitle: '',
    yTitle: 'Fold change',
    yUnit: '',
    yMin: null,
    yMax: null,
    tickLabels: true,
    legend: false,
    colors: [...COLOR_BLIND_SAFE],
    fontFamily: DEFAULT_FONT.name,
    fontSize: 10,
    axisColor: '#000000',
    ...CHART_DEFAULTS,
    ...(isHeatmap(kind) ? heatmapStart() : {}),
    ...(isCombo(kind) ? comboStart() : {}),
    ...(isXy(kind) ? xyStart() : {}),
    ...(isGrouped(kind) ? (isStacked(kind) ? stackedStart() : groupedStart()) : {}),
    ...(isDistributionPlot(kind) || uprightKind(kind) === 'raincloud' ? distStart(kind) : {}),
    ...(isEstimation(kind) ? estimationStart() : {}),
    ...(isXyPreset(kind) ? presetStart(kind) : {}),
    ...(isSurvival(kind) ? survivalStart() : {}),
    ...(isForest(kind) ? forestStart() : {}),
    ...(isPie(kind) ? pieStart() : {}),
    ...(isStackedArea(kind) ? areaStart() : {}),
    ...(isVenn(kind) ? vennStart() : {}),
    ...(isRaster(kind) ? rasterStart() : {}),
    ...(isSankey(kind) ? sankeyStart() : {}),
    title,
  }
}

const CHART_DEFAULTS = {
  title: '',
  titlePosition: 'top',
  titleAlign: 'left',
  yTitleAlign: 'center',
  caption: '',
  captionAlign: 'left',
  errorInside: false,
  barWidth: 0.6,
  test: 'none',
  showNs: false,
  testNote: true,
  welch: true,
  testValue: 0,
  effectSize: false,
  coloredBrackets: true,
  ...AXIS_STYLE_DEFAULTS,
} satisfies Partial<ChartData>

export const withDefaults = (chart: ChartData): ChartData => ({ ...CHART_DEFAULTS, ...chart })

export function moveGroup(chart: ChartData, from: number, to: number): ChartData {
  if (from === to || !chart.groups[from]) return chart
  const move = <T>(list: T[]) => {
    const next = [...list]
    const [item] = next.splice(from, 1)
    if (item !== undefined) next.splice(Math.min(Math.max(to, 0), next.length), 0, item)
    return next
  }
  if (isGrouped(chart.kind)) return { ...chart, groups: move(chart.groups) }
  const colors = chart.groups.map((_, i) => groupColor(chart, i))
  return { ...chart, groups: move(chart.groups), colors: [...move(colors), ...chart.colors.slice(chart.groups.length)] }
}

export const groupColor = (chart: ChartData, index: number) => chart.colors[index % chart.colors.length] ?? '#000000'

const numbersOf = (values: (number | null)[]) => values.filter((v): v is number => v !== null && Number.isFinite(v))

export function stats(values: (number | null)[]): { mean: number; sd: number; sem: number; n: number } | undefined {
  const v = numbersOf(values)
  if (v.length === 0) return undefined
  const mean = v.reduce((a, b) => a + b, 0) / v.length
  const sd = v.length < 2 ? 0 : Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / (v.length - 1))
  return { mean, sd, sem: sd / Math.sqrt(v.length), n: v.length }
}

const CONFIDENCE: Partial<Record<ErrorBars, number>> = { ci90: 0.9, ci95: 0.95, ci99: 0.99 }

/**
 * Where a group's error bar whisker ends (top and bottom, as values), or none.
 * SD, SEM and the confidence intervals are the mean plus and minus a distance;
 * a confidence interval's distance is the t quantile for n - 1 degrees of
 * freedom times the SEM, so it is wide for few replicates. Range, IQR and MAD
 * are not centered on the mean: the whisker keeps the mean as the bar's top but
 * runs from the smallest to the largest value (range), from the lower to the
 * upper quartile (IQR), or the median minus to plus the median absolute
 * deviation (MAD), so its two sides can differ.
 */
export function errorBounds(chart: ChartData, values: number[], s: { mean: number; sd: number; sem: number; n: number }): { low: number; high: number } | undefined {
  if (!usesErrorBars(chart.kind)) return undefined
  return spreadBounds(chart.errorBars, values, s)
}

export function spreadBounds(errorBars: ErrorBars, values: number[], s: { mean: number; sd: number; sem: number; n: number }): { low: number; high: number } | undefined {
  if (values.length === 0) return undefined
  const around = (distance: number) => ({ low: s.mean - distance, high: s.mean + distance })
  const level = CONFIDENCE[errorBars]
  if (level !== undefined) return s.n < 2 ? around(0) : around(jStat.studentt.inv(1 - (1 - level) / 2, s.n - 1) * s.sem)
  switch (errorBars) {
    case 'sd':
      return around(s.sd)
    case 'sem':
      return around(s.sem)
    case 'sd2':
      return around(2 * s.sd)
    case 'sem2':
      return around(2 * s.sem)
    case 'range': {
      const box = boxStats(values)!
      return { low: box.min, high: box.max }
    }
    case 'iqr': {
      const box = boxStats(values)!
      return { low: box.q1, high: box.q3 }
    }
    case 'mad': {
      const median = boxStats(values)!.median
      const mad = quantile([...values.map((v) => Math.abs(v - median))].sort((a, b) => a - b), 0.5)
      return { low: median - mad, high: median + mad }
    }
    default:
      return undefined
  }
}

export const unquote = (cell: string): string => cell.trim().replace(/^["“]([\s\S]*)["”]$/, '$1').trim()

export function parseNumber(text: string): number | null {
  return parseTypedNumber(unquote(text).replace(/\s/g, '').replace(/%$/, ''))
}

export function parsePasted(text: string): ChartGroup[] {
  const rows = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((row, i, all) => row.trim() !== '' || i < all.length - 1)
  const cells = rows.map((row) => row.split(row.includes('\t') ? '\t' : row.includes(';') ? ';' : /,(?=\D)|\s{2,}/))
  const cols = Math.max(0, ...cells.map((row) => row.length))
  const header = cells[0]?.some((cell) => cell.trim() !== '' && parseNumber(cell) === null) ?? false
  const body = header ? cells.slice(1) : cells
  return Array.from({ length: cols }, (_, c) => ({
    name: header ? unquote(cells[0]?.[c] ?? '') || `Group ${c + 1}` : `Group ${c + 1}`,
    values: body.map((row) => parseNumber(row[c] ?? '')),
  }))
}

export function pasteInto(chart: ChartData, text: string, at: { r: number; c: number } = { r: 0, c: 0 }): ChartData {
  const pasted = parsePasted(text)
  if (pasted.length === 0) return chart
  const hasNames = pasted.some((g) => !/^Group \d+$/.test(g.name))
  if (hasNames && at.r === 0 && at.c === 0) return { ...chart, groups: pasted }
  const groups = chart.groups.map((g) => ({ ...g, values: [...g.values] }))
  pasted.forEach((p, i) => {
    const c = at.c + i
    const group = (groups[c] ??= { name: hasNames ? p.name : `Group ${c + 1}`, values: [] })
    if (hasNames) group.name = p.name
    p.values.forEach((value, j) => (group.values[at.r + j] = value))
  })
  return { ...chart, groups: evenRows(groups) }
}

export function evenRows(groups: ChartGroup[]): ChartGroup[] {
  const rows = Math.max(0, ...groups.map((g) => g.values.length))
  return groups.map((g) => ({ ...g, values: Array.from({ length: rows }, (_, i) => g.values[i] ?? null) }))
}

export const rowCount = (chart: ChartData) => Math.max(0, ...chart.groups.flatMap((g) => [g.values.length, ...(g.sets ?? []).map((set) => set.length)]))

export function setValue(chart: ChartData, c: number, r: number, text: string): ChartData {
  const groups = chart.groups.map((g, i) => (i === c ? { ...g, values: [...g.values] } : g))
  const group = groups[c]
  if (!group) return chart
  group.values[r] = parseNumber(text)
  return { ...chart, groups: evenRows(groups) }
}

export const renameGroup = (chart: ChartData, c: number, name: string): ChartData => ({ ...chart, groups: chart.groups.map((g, i) => (i === c ? { ...g, name } : g)) })

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

export function sampleGradient(stops: readonly string[], count: number): string[] {
  if (count <= 1) return [stops[0] ?? '#000000']
  return Array.from({ length: count }, (_, i) => {
    const at = (i / (count - 1)) * (stops.length - 1)
    const lo = Math.floor(at)
    const a = hexToRgb(stops[lo] ?? '#000000')
    const b = hexToRgb(stops[Math.min(lo + 1, stops.length - 1)] ?? '#000000')
    const t = at - lo
    return '#' + a.map((v, k) => Math.round(v + ((b[k] ?? v) - v) * t).toString(16).padStart(2, '0')).join('')
  })
}

export function respreadGradient(before: ChartData, after: ChartData): ChartData {
  const stops = before.colorGradient
  if (!stops) return after
  const was = Math.max(coloredCount(before), 2)
  const same = before.colors.length === was && sampleGradient(stops, was).every((c, i) => c.toLowerCase() === before.colors[i]?.toLowerCase())
  const now = Math.max(coloredCount(after), 2)
  if (!same || now === was) return after
  return { ...after, colors: sampleGradient(stops, now) }
}

export const addGroup = (chart: ChartData): ChartData =>
  respreadGradient(chart, {
    ...chart,
    groups: [...chart.groups, { name: `Group ${chart.groups.length + 1}`, values: Array.from({ length: rowCount(chart) }, () => null) }],
  })

export function removeGroup(chart: ChartData, c: number): ChartData {
  if (!chart.groups[c]) return chart
  if (isGrouped(chart.kind)) return { ...chart, groups: chart.groups.filter((_, i) => i !== c) }
  return respreadGradient(chart, removeColoredGroup(chart, c))
}

function removeColoredGroup(chart: ChartData, c: number): ChartData {
  const xy = hasXColumn(chart.kind)
  const first = xy ? 1 : 0
  const at = Math.max(c - first, 0)
  const colored = Math.max(chart.groups.length - first, 0)
  const colors = Array.from({ length: colored }, (_, i) => groupColor(chart, i))
  const gone = colors.splice(at, 1)
  const next = { ...chart, groups: chart.groups.filter((_, i) => i !== c), colors: [...colors, ...chart.colors.slice(colored), ...gone] }
  if (!xy || !chart.xy) return next
  const settings = chart.xy
  const markers = Array.from({ length: colored }, (_, i) => markerFor(settings, i)).filter((_, i) => i !== at)
  return { ...next, xy: { ...settings, markers } }
}

export function addRow(chart: ChartData): ChartData {
  const rows = rowCount(chart) + 1
  const grow = (values: (number | null)[]) => [...values, ...Array<null>(Math.max(rows - values.length, 0)).fill(null)]
  return { ...chart, groups: chart.groups.map((g) => ({ ...g, values: grow(g.values), ...(g.sets && { sets: g.sets.map(grow) }) })) }
}

export const removeRow = (chart: ChartData, r: number): ChartData => ({
  ...chart,
  groups: chart.groups.map((g) => ({ ...g, values: g.values.filter((_, i) => i !== r), ...(g.sets && { sets: g.sets.map((set) => set.filter((_, i) => i !== r)) }) })),
  ...(chart.rowNames && { rowNames: chart.rowNames.filter((_, i) => i !== r) }),
  ...(chart.toNames && { toNames: chart.toNames.filter((_, i) => i !== r) }),
})

export function restoreRow(chart: ChartData, before: ChartData, r: number): ChartData {
  const insert = <T>(list: T[], item: T) => [...list.slice(0, r), item, ...list.slice(r)]
  const names = chart.rowNames ?? []
  const targets = chart.toNames ?? []
  return {
    ...chart,
    groups: evenRows(
      chart.groups.map((g, c) => ({
        ...g,
        values: insert(g.values, before.groups[c]?.values[r] ?? null),
        ...(g.sets && { sets: g.sets.map((set, j) => (set.length >= r ? insert(set, before.groups[c]?.sets?.[j]?.[r] ?? null) : set)) }),
      })),
    ),
    ...(before.rowNames && { rowNames: insert(Array.from({ length: Math.max(names.length, r) }, (_, i) => names[i] ?? ''), before.rowNames[r] ?? '') }),
    ...(before.toNames && { toNames: insert(Array.from({ length: Math.max(targets.length, r) }, (_, i) => targets[i] ?? ''), before.toNames[r] ?? '') }),
  }
}

const barEndsOutward = (chart: ChartData) => ['bar', 'dots-bars', 'bar-line'].includes(uprightKind(chart.kind)) && !chart.errorInside

export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) hi = lo + 1
  const raw = (hi - lo) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? power * 10
  const first = Math.floor(lo / step + 1e-9) * step
  const last = Math.ceil(hi / step - 1e-9) * step
  const ticks: number[] = []
  for (let t = first; t <= last + step / 2; t += step) ticks.push(Number(t.toPrecision(12)))
  return ticks
}

export function yAxis(source: ChartData, count = 5): { min: number; max: number; ticks: number[] } {
  const log = source.yScale === 'log'
  const chart = log ? { ...source, groups: positiveOnly(source.groups) } : source
  const spans = valueSpans(chart)
  if (isCombo(chart.kind) && !comboOf(chart).rightAxis) {
    const line = lineChart(source)
    spans.push(...valueSpans(log ? { ...line, groups: positiveOnly(line.groups) } : line))
  }
  spans.push(...(chart.referenceLines ?? []).map((r) => r.value).filter((value) => Number.isFinite(value)))
  if (log) return logAxis(chart, spans.filter((value) => value > 0), count)
  const fromZero = startsAtZero(chart.kind)
  let lo = Math.min(...spans, fromZero ? 0 : Infinity)
  let hi = Math.max(...spans, fromZero ? 0 : -Infinity)
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) [lo, hi] = [0, 1]
  if (lo >= 0 && !fromZero && lo < hi * 0.3) lo = 0
  const auto = niceTicks(chart.yMin ?? lo, chart.yMax ?? hi, count)
  const min = chart.yMin ?? auto[0] ?? 0
  const max = chart.yMax ?? auto.at(-1) ?? 1
  if (!(max > min)) return { min, max: min + 1, ticks: [min, min + 1] }
  return { min, max, ticks: niceTicks(min, max, count).filter((t) => t >= min - 1e-9 && t <= max + 1e-9) }
}

export function valueSpans(chart: ChartData): number[] {
  if (isGrouped(chart.kind)) return groupedSpans(chart)
  return chart.groups.flatMap((g) => {
    const s = stats(g.values)
    if (!s) return []
    const bounds = errorBounds(chart, numbersOf(g.values), s)
    const ends = bounds ? (barEndsOutward(chart) ? [s.mean >= 0 ? bounds.high : bounds.low] : [bounds.low, bounds.high]) : [s.mean]
    return [...ends, s.mean, ...(usesSpread(chart.kind) ? numbersOf(g.values) : [])]
  })
}

function logAxis(chart: ChartData, spans: number[], count: number): { min: number; max: number; ticks: number[] } {
  const typedMin = chart.yMin !== null && chart.yMin > 0 ? chart.yMin : null
  const typedMax = chart.yMax !== null && chart.yMax > 0 ? chart.yMax : null
  let lo = Math.min(...spans)
  let hi = Math.max(...spans)
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) [lo, hi] = [1, 10]
  const auto = logRange(typedMin ?? lo, typedMax ?? hi)
  const min = typedMin ?? auto.min
  const max = typedMax ?? auto.max
  if (!(max > min)) return { min, max: min * 10, ticks: [min, min * 10] }
  return { min, max, ticks: logTicks(min, max, count) }
}

export type TextRole = { kind: 'group'; index: number } | { kind: 'reference'; index: number } | { kind: 'title' | 'yTitle' | 'xTitle' | 'lineTitle' | 'caption' | 'tick' | 'legend' | 'stats' }
export type ChartText = { text: string; x: number; y: number; size: number; color: string; font: string; anchor: 'start' | 'middle' | 'end'; rotate?: boolean; angle?: number; bold?: boolean; role: TextRole }
export type ChartDrawing = {
  rects: { x: number; y: number; width: number; height: number; fill: string }[]
  lines: ChartLine[]
  gridLines: ChartLine[]
  polylines: { points: { x: number; y: number }[]; color: string; width: number; dash?: number[] }[]
  polygons: { points: { x: number; y: number }[]; fill: string; stroke: string; width: number }[]
  bands?: ChartBand[]
  dots: ChartDot[]
  texts: ChartText[]
  plot: { left: number; top: number; width: number; height: number; band: number }
  horizontal: boolean
  crowded: boolean
  columns: ({ x: number; y: number; width: number; height: number } | undefined)[]
}

export type ChartBand = { points: { x: number; y: number }[]; fill: string }

export function bandShapes(ends: readonly ({ x: number; low: number; high: number } | undefined)[], fill: string): ChartBand[] {
  const bands: ChartBand[] = []
  let run: { x: number; low: number; high: number }[] = []
  const flush = () => {
    if (run.length > 1) bands.push({ points: [...run.map((e) => ({ x: e.x, y: e.high })), ...run.map((e) => ({ x: e.x, y: e.low })).reverse()], fill })
    run = []
  }
  for (let i = 0; i < ends.length; i++) {
    const end = ends[i]
    if (end) run.push(end)
    else flush()
  }
  flush()
  return bands
}

export type DotShape = 'circle' | 'square' | 'triangle' | 'diamond'
export type ChartDot = { x: number; y: number; r: number; fill: string; stroke?: string; shape?: DotShape }

export function dotCorners(dot: ChartDot): { x: number; y: number }[] | undefined {
  const { x, y, r } = dot
  if (dot.shape === 'square') {
    const a = r * 0.9
    return [{ x: x - a, y: y - a }, { x: x + a, y: y - a }, { x: x + a, y: y + a }, { x: x - a, y: y + a }]
  }
  if (dot.shape === 'triangle') {
    const t = r * 1.3
    return [{ x, y: y - t }, { x: x + t * 0.95, y: y + t * 0.6 }, { x: x - t * 0.95, y: y + t * 0.6 }]
  }
  if (dot.shape === 'diamond') {
    const a = r * 1.25
    return [{ x, y: y - a }, { x: x + a, y }, { x, y: y + a }, { x: x - a, y }]
  }
  return undefined
}

export type Measure = (text: string, size: number, font: string, bold?: boolean) => number
export const roughMeasure: Measure = (text, size, _font, bold) => text.length * size * (bold ? 0.6 : 0.55)

export const TITLE_WEIGHT = 600

export const yLabel = (chart: ChartData) => {
  const unit = isPercent(chart) ? '%' : chart.yUnit.trim()
  return unit ? `${chart.yTitle} (${unit})`.trim() : chart.yTitle
}

function wrap(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && !fits(next)) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines
}

export const MIN_TEXT = 5
const LINE = 1.2
const SIN45 = Math.SQRT1_2

const shrinkFloor = (size: number) => Math.min(size, Math.max(MIN_TEXT, size * 0.7))

function twoLines(text: string, width: (line: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length < 2) return [text]
  let best = [text]
  let longest = Infinity
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const longer = Math.max(...lines.map(width))
    if (longer < longest) [best, longest] = [lines, longer]
  }
  return best
}

export function fitText(text: string, room: number, size: number, floor: number, width: (line: string, size: number) => number, maxLines = Infinity): { size: number; lines: string[] } {
  if (!text) return { size, lines: [] }
  const full = width(text, size)
  if (full <= room) return { size, lines: [text] }
  if ((size * room) / full >= floor) return { size: (size * room) / full, lines: [text] }
  const least = Math.min(size, MIN_TEXT)
  for (let s = size; s >= least - 1e-9; s -= 0.25) {
    const lines = wrap(text, (line) => width(line, s) <= room)
    if (lines.length <= maxLines && lines.every((line) => width(line, s) <= room)) return { size: s, lines }
  }
  const lines = maxLines === 2 ? twoLines(text, (line) => width(line, least)) : wrap(text, (line) => width(line, least) <= room)
  return { size: least, lines }
}

export type GroupLabels = {
  size: number
  lines: string[][]
  angle: 0 | -45 | -90
  depth: number
  reach: number
}

export function fitGroupLabels(names: string[], band: number, size: number, width: (line: string, size: number) => number, maxDepth = Infinity): GroupLabels {
  const room = band * 0.92
  const floor = shrinkFloor(size)
  const widest = (lists: string[][], s: number) => Math.max(0, ...lists.flat().map((line) => width(line, s)))
  const sizeFor = (lists: string[][]) => Math.min(size, (size * room) / Math.max(widest(lists, size), 1e-6))
  const level = (lists: string[][], s: number): GroupLabels => ({ size: s, lines: lists, angle: 0, depth: 6 + s * 1.25 + (Math.max(1, ...lists.map((l) => l.length)) - 1) * s * LINE, reach: 0 })
  const single = names.map((name) => [name])
  if (sizeFor(single) >= floor) return level(single, sizeFor(single))
  const wrapped = names.map((name) => twoLines(name, (line) => width(line, size)))
  if (sizeFor(wrapped) >= floor) return level(wrapped, sizeFor(wrapped))
  const tilt = Math.min(size, band / 1.5)
  if (tilt >= Math.min(size, MIN_TEXT)) {
    const drop = (s: number) => 6 + s * 0.8 + widest(single, s) * SIN45
    const s = drop(tilt) <= maxDepth ? tilt : Math.max((tilt * maxDepth) / drop(tilt), Math.min(size, MIN_TEXT))
    return { size: s, lines: single, angle: -45, depth: drop(s), reach: (widest(single, s) + s) * SIN45 - s * 0.3 }
  }
  const upright = Math.max(Math.min(size, band / 1.15), Math.min(size, MIN_TEXT))
  return { size: upright, lines: single, angle: -90, depth: 8 + widest(single, upright), reach: 0 }
}

const FOOT_DROP = 0.35
const FOOT_DOT = 0.3
const LABEL_LIFT = 0.2
const LABEL_SIDE = 0.35
const GLYPH_HEIGHT = 0.75

type Box = { x1: number; y1: number; x2: number; y2: number }
const meets = (p: Box, q: Box) => p.x1 < q.x2 && q.x1 < p.x2 && p.y1 < q.y2 && q.y1 < p.y2

type BracketPlace = { size: number; rowStep: number; horizontal: boolean; dots: boolean; x: (group: number) => number }

function bracketInk(pair: { a: number; b: number; width: number }, row: number, at: BracketPlace): { label: Box; marks: Box[] } {
  const { size } = at
  const by = -(row + 0.35) * at.rowStep
  const x1 = at.x(pair.a)
  const x2 = at.x(pair.b)
  const middle = (x1 + x2) / 2
  const pad = size * 0.1
  const label = at.horizontal
    ? { x1: middle - (GLYPH_HEIGHT - LABEL_SIDE) * size - pad, y1: by - LABEL_SIDE * size - pair.width - pad, x2: middle + LABEL_SIDE * size + pad, y2: by - LABEL_SIDE * size + pad }
    : { x1: middle - pair.width / 2 - pad, y1: by - (LABEL_LIFT + GLYPH_HEIGHT) * size - pad, x2: middle + pair.width / 2 + pad, y2: by - LABEL_LIFT * size + pad }
  if (pair.a === pair.b) return { label, marks: [] }
  const footHalf = at.dots ? FOOT_DOT * size : 0.5
  const footLow = by + (FOOT_DROP + (at.dots ? FOOT_DOT * 2 : 0)) * size
  return {
    label,
    marks: [{ x1, y1: by - 0.5, x2, y2: by + 0.5 }, ...[x1, x2].map((foot) => ({ x1: foot - footHalf, y1: by, x2: foot + footHalf, y2: footLow }))],
  }
}

function bracketRows<T extends { a: number; b: number; width: number }>(pairs: T[], at: BracketPlace): (T & { row: number })[] {
  const placed: { pair: T; row: number; label: Box; marks: Box[] }[] = []
  for (const pair of [...pairs].sort((p, q) => p.b - p.a - (q.b - q.a) || p.a - q.a)) {
    for (let row = 0; ; row++) {
      const ink = bracketInk(pair, row, at)
      const clear = placed.every(
        (other) =>
          (other.row !== row || pair.b <= other.pair.a || pair.a >= other.pair.b) &&
          ![other.label, ...other.marks].some((box) => meets(box, ink.label)) &&
          !ink.marks.some((box) => meets(box, other.label)),
      )
      if (clear) {
        placed.push({ pair, row, ...ink })
        break
      }
    }
  }
  return placed.map(({ pair, row }) => ({ ...pair, row }))
}

export const DOT_RADIUS = 3

const COLUMN_SHARE: Partial<Record<ChartKind, number>> = { line: 0.5, slope: 0.5, 'dots-box': 0.55, 'dots-violin': 0.85, raincloud: 0.95 }
export const columnHalf = (kind: ChartKind, half: number) => half * (COLUMN_SHARE[uprightKind(kind)] ?? 1)

const SLASH = 0.25

function cutAtGap(v: Pick<ChartDrawing, 'rects' | 'lines'>, gapTop: number, gapBottom: number, size: number, ink: string) {
  const rise = size * SLASH
  const rects: ChartDrawing['rects'] = []
  for (const r of v.rects) {
    if (r.y >= gapTop || r.y + r.height <= gapBottom) {
      rects.push(r)
      continue
    }
    rects.push({ ...r, height: gapTop - r.y }, { ...r, y: gapBottom, height: r.y + r.height - gapBottom })
    for (const edge of [gapTop, gapBottom]) v.lines.push({ x1: r.x - 2, y1: edge + rise, x2: r.x + r.width + 2, y2: edge - rise, color: ink, width: 1 })
  }
  v.rects.splice(0, v.rects.length, ...rects)
  const lines: ChartLine[] = []
  for (const l of v.lines) {
    const [lo, hi] = [Math.min(l.y1, l.y2), Math.max(l.y1, l.y2)]
    if (l.x1 !== l.x2 || lo >= gapTop || hi <= gapBottom) lines.push(l)
    else lines.push({ ...l, y1: lo, y2: gapTop }, { ...l, y1: gapBottom, y2: hi })
  }
  v.lines.splice(0, v.lines.length, ...lines)
}

function breakFrame(frame: ChartLine[], gap: { start: number; end: number }, at: { left: number; top: number; valueLen: number; horizontal: boolean; axisSide: number; size: number; ink: string }): ChartLine[] {
  const { left, top, valueLen, horizontal, size, ink } = at
  const reach = size * 0.45
  const rise = size * SLASH
  const [a, b] = horizontal ? [left + gap.start, left + gap.end] : [top + valueLen - gap.end, top + valueLen - gap.start]
  const out: ChartLine[] = []
  const sides = new Set<number>([at.axisSide])
  for (const l of frame) {
    const along = horizontal ? l.y1 === l.y2 : l.x1 === l.x2
    const [p1, p2] = horizontal ? [l.x1, l.x2] : [l.y1, l.y2]
    const [lo, hi] = [Math.min(p1, p2), Math.max(p1, p2)]
    if (!along || lo >= a || hi <= b) {
      out.push(l)
      continue
    }
    sides.add(horizontal ? l.y1 : l.x1)
    out.push(horizontal ? { ...l, x1: lo, x2: a } : { ...l, y1: lo, y2: a }, horizontal ? { ...l, x1: b, x2: hi } : { ...l, y1: b, y2: hi })
  }
  for (const side of sides)
    for (const edge of [a, b])
      out.push(horizontal ? { x1: edge - rise, y1: side + reach, x2: edge + rise, y2: side - reach, color: ink, width: 1 } : { x1: side - reach, y1: edge + rise, x2: side + reach, y2: edge - rise, color: ink, width: 1 })
  return out
}

export function drawChart(source: ChartData, plainMeasure: Measure = roughMeasure): ChartDrawing {
  const full = withDefaults(source)
  const measure = scriptMeasure(plainMeasure)
  if (isHeatmap(full.kind)) return drawHeatmap(markChartScripts(full), measure)
  if (isXy(full.kind)) return drawXy(markChartScripts(full), measure)
  if (isDistributionPlot(full.kind)) return drawDistribution(markChartScripts(full), measure)
  if (isEstimation(full.kind)) return drawEstimation(markChartScripts(full), measure)
  if (isXyPreset(full.kind)) return drawXy(markChartScripts(full), measure, chartScene(source))
  if (isSurvival(full.kind)) return drawSurvival(markChartScripts(full), measure)
  if (isForest(full.kind)) return drawForest(markChartScripts(full), measure)
  if (isPie(full.kind)) return drawPie(markChartScripts(full), measure)
  if (isStackedArea(full.kind)) return drawArea(markChartScripts(full), measure)
  if (isVenn(full.kind)) return drawVenn(markChartScripts(full), measure)
  if (isRaster(full.kind)) return drawRaster(markChartScripts(full), measure)
  if (isSankey(full.kind)) return drawSankey(markChartScripts(full), measure)
  const log = full.yScale === 'log'
  const chart = markChartScripts(log ? { ...full, groups: positiveOnly(full.groups) } : full)
  const horizontal = isHorizontal(chart.kind)
  const kind = uprightKind(chart.kind)
  type Shapes = Pick<ChartDrawing, 'rects' | 'lines' | 'polylines' | 'polygons' | 'dots' | 'columns'> & { bands: ChartBand[] }
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [], columns: [] }
  const v: Shapes = { rects: [], lines: [], polylines: [], polygons: [], dots: [], columns: [], bands: [] }
  const errorBand = kind === 'line' && chart.errorStyle === 'band'
  const bandEnds: ({ x: number; low: number; high: number } | undefined)[] = []
  const starTexts: { text: string; x: number; y: number }[] = []
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const titleSize = size + 1
  const headSize = size + 3
  const ink = chart.axisColor
  const label = yLabel(chart)
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number }) => d.texts.push({ size, color: ink, font, ...t })
  const width = (line: string, s: number) => measure(line, s, font)
  const boldWidth = (line: string, s: number) => measure(line, s, font, true)
  const combo = isCombo(kind) ? comboOf(chart) : undefined
  const comboLine = combo && lineChart(chart)
  const ownAxis = !!combo?.rightAxis
  const rightLabel = combo && ownAxis ? lineLabel(combo) : ''
  const legendItems: { name: string; color: string; mark?: 'line' }[] =
    kind === 'line' || kind === 'slope' ? [{ name: chart.yTitle || 'Mean', color: groupColor(chart, 0) }] : chart.groups.map((g, i) => ({ name: g.name, color: groupColor(chart, i) }))
  const grouped = isGrouped(kind)
  const k = grouped ? subgroupCount(chart) : 1
  if (grouped) {
    const items = Array.from({ length: k }, (_, j) => ({ name: subgroupLabel(chart, j), color: groupColor(chart, j) }))
    legendItems.splice(0, legendItems.length, ...(isStacked(kind) ? items.reverse() : items))
  }
  const slots = barSlots(chart)
  const edges = byLines(chart) ? bandEdges(chart) : undefined
  const barColor = (i: number) => {
    const mean = edges && stats(chart.groups[i]?.values ?? [])?.mean
    return edges && mean !== undefined ? groupColor(chart, bandOf(edges, mean)) : groupColor(chart, i)
  }
  if (edges) legendItems.splice(0, legendItems.length, ...bandNames(edges).map((name, j) => ({ name, color: groupColor(chart, j) })))
  if (combo) {
    const oneColor = chart.groups.every((_, i) => groupColor(chart, i).toLowerCase() === groupColor(chart, 0).toLowerCase())
    if (oneColor) legendItems.splice(0, legendItems.length, { name: chart.yTitle || 'Bars', color: groupColor(chart, 0) })
    legendItems.push({ name: combo.title || 'Line', color: combo.color, mark: 'line' })
  }

  const test = testFor(kind, chart.test)
  const result =
    test === 'none'
      ? undefined
      : test === 'twoway'
        ? runTwoWay(groupedCells(full), { effectSize: chart.effectSize, names: chart.groups.map((g) => g.name), factor: chart.xTitle.trim() })
        : runTest(test, full.groups.map((g) => g.values), {
            welch: chart.welch,
            correction: chart.correction,
            value: chart.testValue,
            effectSize: chart.effectSize,
            names: chart.groups.map((g) => g.name),
          })
  const pairs = (result?.comparisons ?? []).filter((c) => chart.showNs || c.p < 0.05).map((c) => ({ ...c, width: measure(stars(c.p), size, font) }))
  const rowStep = size * 1.5

  const captionSize = size - 1
  const testNote = test !== 'none' && chart.testNote ? (result?.note ?? 'Not enough data for the test.') : ''
  const note = testNote
  const captionText = [chart.caption.trim(), note].filter(Boolean).join('\n')
  const captionLines = captionText ? wrap(captionText, (line) => measure(line, captionSize, font) <= chart.width) : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const head = fitText(chart.title.trim(), chart.width, headSize, shrinkFloor(headSize), boldWidth)
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const overPlot = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const titleDepth = (fit: { size: number; lines: string[] }) => (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)

  const breakGap = Math.max(6, size * 0.8)
  const breakSpacing = (axis: { min: number; max: number }) => (horizontal ? Math.max(...[axis.min, axis.max, chart.axisBreak?.from ?? 0, chart.axisBreak?.to ?? 0].map((t) => width(String(Number(t.toPrecision(6))), size))) + size * 0.8 : size * 1.3)
  const barHalf = (band: number) => (band * Math.min(Math.max(chart.barWidth, 0.1), 0.95)) / 2
  const plan = (guess: { w: number; h: number }) => {
    const valueGuess = horizontal ? guess.w : guess.h
    const tickRoom = (n: number) => {
      const ticks = yAxis(chart, n).ticks
      const format = tickFormatter(ticks, log)
      return horizontal ? Math.max(0, ...ticks.map((t) => width(format(t), size))) * 1.6 : size * 2.2
    }
    let count = 5
    while (count > 2 && valueGuess / count < tickRoom(count)) count--
    const axis = yAxis(chart, count)
    const brk = activeBreak(chart, axis)
    const shownTicks = brk ? breakScale(axis, brk, valueGuess, breakGap, count, breakSpacing(axis)).ticks : axis.ticks
    const formatTick = tickFormatter(shownTicks, log)
    const tickWidth = chart.tickLabels ? Math.max(0, ...shownTicks.map((t) => width(formatTick(t), size))) : 0
    const lineAxis = comboLine && ownAxis && comboLine.groups.some((g) => g.values.some((value) => value !== null && Number.isFinite(value))) ? yAxis(comboLine, count) : undefined
    const formatLineTick = tickFormatter(lineAxis?.ticks ?? [], false)
    const lineTickWidth = lineAxis && chart.tickLabels ? Math.max(0, ...lineAxis.ticks.map((t) => width(formatLineTick(t), size))) : 0
    const rightFit = fitText(rightLabel, Math.max(valueGuess, 20), titleSize, shrinkFloor(titleSize), width, 2)
    const rightAxisRoom = lineAxis ? (chart.tickLabels ? lineTickWidth + 8 : 6) + titleDepth(rightFit) : 0
    const yFit = fitText(label, Math.max(valueGuess, 20), titleSize, shrinkFloor(titleSize), width, 2)
    const xFit = fitText(chart.xTitle, Math.max(horizontal ? guess.h : guess.w, 20), titleSize, shrinkFloor(titleSize), width, 2)
    const legendRoom = Math.max(chart.height - overPlot - captionBlock - 2, size * 2)
    const legendSize = chart.legend ? Math.max(Math.min(size, legendRoom / (legendItems.length * 1.6)), Math.min(size, MIN_TEXT)) : size
    const legendColumns = chart.legend ? Math.max(1, Math.ceil((legendItems.length * legendSize * 1.6) / legendRoom)) : 1
    const legendPerColumn = Math.ceil(legendItems.length / legendColumns)
    const legendItemWidth = Math.max(0, ...legendItems.map((item) => width(item.name, legendSize))) + legendSize * 2.2
    const legendWidth = chart.legend ? legendItemWidth * legendColumns : 0
    const rightOfPlot = rightAxisRoom + (chart.legend ? legendWidth + 8 : lineAxis ? 2 : size)
    const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock

    let left: number
    let axisBottom: number
    let names: GroupLabels
    if (horizontal) {
      const band = guess.h / Math.max(chart.groups.length, 1)
      const room = Math.max(chart.width * 0.4 - titleDepth(xFit), size * 3)
      const maxLines = Math.max(1, Math.floor(band / (size * LINE)))
      const fits = chart.groups.map((g) => fitText(g.name, room, size, shrinkFloor(size), width, maxLines))
      const s = Math.min(size, ...fits.map((f) => f.size))
      const lines = chart.groups.map((g) => (width(g.name, s) <= room ? [g.name] : wrap(g.name, (line) => width(line, s) <= room)))
      const widest = Math.max(0, ...lines.flat().map((line) => width(line, s)))
      names = { size: s, lines, angle: 0, depth: chart.tickLabels ? widest + 8 : 6, reach: 0 }
      left = titleDepth(xFit) + names.depth
      axisBottom = (chart.tickLabels ? size * 1.8 : 6) + titleDepth(yFit)
    } else {
      left = titleDepth(yFit) + tickWidth + 8
      const band = Math.max(chart.width - left - rightOfPlot, 20) / Math.max(chart.groups.length, 1)
      names = chart.tickLabels ? fitGroupLabels(chart.groups.map((g) => g.name), band, size, width, chart.height * 0.35) : { size, lines: [], angle: 0, depth: 6, reach: 0 }
      const k = Math.max(chart.groups.length, 1)
      const room = chart.width - rightOfPlot
      left = Math.max(left, (names.reach + 1 - room / (2 * k)) / (1 - 1 / (2 * k)))
      axisBottom = names.depth + titleDepth(xFit)
    }
    return { axis, brk, count, lineAxis, formatLineTick, lineTickWidth, rightFit, yFit, xFit, legendSize, legendPerColumn, legendItemWidth, legendWidth, rightOfPlot, left, axisBottom, bottom: axisBottom + bottomExtra, names }
  }
  const placePlot = (p: ReturnType<typeof plan>) => {
    const groupLen = horizontal ? Math.max(chart.height - overPlot - p.bottom, 20) : Math.max(chart.width - p.left - p.rightOfPlot, 20)
    const band = groupLen / Math.max(chart.groups.length, 1)
    const x = (i: number) => band * ((slots[i] ?? i) + 0.5)
    const foot = grouped ? (at: number) => cellMiddle(band, barHalf(band), k, at) : (at: number) => band * (at + 0.5)
    const placeOf = (c: number) => (grouped ? (slots[Math.floor(c / k)] ?? 0) * k + (c % k) : (slots[c] ?? c))
    const byPlace = pairs.map((p) => {
      const [pa, pb] = [placeOf(p.a), placeOf(p.b)]
      return pa <= pb ? { ...p, a: pa, b: pb, ga: p.a, gb: p.b } : { ...p, a: pb, b: pa, ga: p.b, gb: p.a }
    })
    const brackets = bracketRows(byPlace, { size, rowStep, horizontal, dots: chart.coloredBrackets, x: foot })
    const bracketRowCount = Math.max(0, ...brackets.map((b) => b.row + 1))
    const labelReach = horizontal ? Math.max(0, ...brackets.map((b) => (b.row + 0.35) * rowStep + LABEL_SIDE * size + b.width)) : 0
    const bracketRoom = bracketRowCount > 0 ? Math.max(bracketRowCount * rowStep + size, labelReach + size * 0.5) : 0
    const right = p.rightOfPlot + (horizontal ? bracketRoom : 0)
    const top = overPlot + (horizontal ? 0 : bracketRowCount * rowStep)
    const w = horizontal ? Math.max(chart.width - p.left - right, 20) : groupLen
    const h = horizontal ? groupLen : Math.max(chart.height - top - p.bottom, 20)
    const valueLen = horizontal ? w : h
    const crowded = bracketRowCount > 0 && valueLen < Math.max((horizontal ? chart.width : chart.height) * 0.25, size * 6)
    return { band, x, foot, brackets, top, w, h, crowded }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  let placed = placePlot(layout)
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: placed.w, h: placed.h })
    const nextPlaced = placePlot(next)
    const settled = Math.abs(nextPlaced.w - placed.w) < 0.5 && Math.abs(nextPlaced.h - placed.h) < 0.5
    layout = next
    placed = nextPlaced
    if (settled) break
  }
  const { axis, brk, count, lineAxis, formatLineTick, lineTickWidth, rightFit, yFit, xFit, left, axisBottom, names, legendSize, legendPerColumn, legendItemWidth, legendWidth } = layout
  const { band, x, foot, brackets, top, w, h, crowded } = placed
  const valueLen = horizontal ? w : h
  const scale = brk && breakScale(axis, brk, valueLen, breakGap, count, breakSpacing(axis))
  const y = (value: number) => valueLen - (scale ? scale.at(value) : axisShare(value, axis, log) * valueLen)
  const ticks = scale ? scale.ticks : axis.ticks
  const formatTick = tickFormatter(ticks, log)
  const half = barHalf(band)
  const cap = kind === 'line' || kind === 'slope' ? columnHalf('line', half) : Math.min(half * 0.5, 6)
  const lineY = (value: number) => (lineAxis ? valueLen - axisShare(value, lineAxis, false) * valueLen : y(value))

  const frame = frameLines(chart.frame, { left, top, w, h }, ink)
  d.lines.push(...(scale ? breakFrame(frame, scale.gap, { left, top, valueLen, horizontal, axisSide: horizontal ? top + h : left, size, ink }) : frame))
  d.gridLines.push(...gridLines(chart, { left, top, w, h }, ticks, (t) => valueLen - y(t), horizontal))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of ticks) {
    if (horizontal) {
      const tx = left + valueLen - y(t)
      d.lines.push({ x1: tx, y1: top + h, x2: tx, y2: top + h + tick, color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatTick(t), x: tx, y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
    } else {
      d.lines.push({ x1: left - tick, y1: top + y(t), x2: left, y2: top + y(t), color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatTick(t), x: left - 6, y: top + y(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
    }
  }
  if (lineAxis) {
    const rx = left + w
    if (chart.frame === 'open') d.lines.push({ x1: rx, y1: top, x2: rx, y2: top + h, color: ink, width: 1 })
    for (const t of lineAxis.ticks) {
      const ty = top + valueLen - axisShare(t, lineAxis, false) * valueLen
      d.lines.push({ x1: rx, y1: ty, x2: rx + tick, y2: ty, color: ink, width: 1 })
      if (chart.tickLabels) text({ text: formatLineTick(t), x: rx + 6, y: ty + size * 0.35, anchor: 'start', role: { kind: 'tick' } })
    }
    const titleX = rx + (chart.tickLabels ? lineTickWidth + 8 : 6)
    rightFit.lines.forEach((line, i) => text({ text: line, x: titleX + rightFit.size * (0.9 + i * LINE), y: top + h / 2, size: rightFit.size, anchor: 'middle', rotate: true, role: { kind: 'lineTitle' } }))
  }
  const levelTitle = (fit: { size: number; lines: string[] }, align: 'left' | 'center' | 'right', role: TextRole) => {
    const y0 = top + h + axisBottom - (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)
    const lx = align === 'left' ? left : align === 'right' ? left + w : left + w / 2
    const anchor = align === 'left' ? 'start' : align === 'right' ? 'end' : 'middle'
    fit.lines.forEach((line, i) => text({ text: line, x: lx, y: y0 + fit.size * (0.35 + (i + 1) * LINE), size: fit.size, anchor, role }))
  }
  const standingTitle = (fit: { size: number; lines: string[] }, align: 'left' | 'center' | 'right', role: TextRole) =>
    fit.lines.forEach((line, i) => {
      const along = width(line, fit.size) / 2
      const ly = align === 'left' ? top + h - along : align === 'right' ? top + along : top + h / 2
      text({ text: line, x: fit.size * (0.9 + i * LINE), y: ly, size: fit.size, anchor: 'middle', rotate: true, role })
    })
  if (label) {
    if (horizontal) levelTitle(yFit, chart.yTitleAlign, { kind: 'yTitle' })
    else standingTitle(yFit, chart.yTitleAlign, { kind: 'yTitle' })
  }
  if (chart.xTitle) {
    if (horizontal) standingTitle(xFit, 'center', { kind: 'xTitle' })
    else levelTitle(xFit, 'center', { kind: 'xTitle' })
  }

  const barLike = kind === 'bar' || kind === 'dots-bars' || kind === 'bar-line'
  const colHalf = columnHalf(kind, half)
  const profiles = chart.groups.map((g) => (kind === 'violin' || kind === 'dots-violin' || kind === 'raincloud' ? violinProfile(numbersOf(g.values)) : []))
  const densest = Math.max(1e-9, ...profiles.filter((p) => p.length > 1).flatMap((p) => p.map((pt) => pt.density)))
  const means: { x: number; y: number }[] = []
  chart.groups.forEach((g, i) => {
    const s = stats(g.values)
    const c = kind === 'line' || kind === 'slope' ? groupColor(chart, 0) : barColor(i)
    if (chart.tickLabels) {
      const lines = names.lines[i] ?? [g.name]
      const s = names.size
      const role = { kind: 'group', index: i } as const
      if (horizontal) lines.forEach((line, j) => text({ text: line, x: left - 6, y: top + x(i) + s * 0.35 + (j - (lines.length - 1) / 2) * s * LINE, size: s, anchor: 'end', role }))
      else if (names.angle === -45) text({ text: g.name, x: left + x(i) + s * 0.3, y: top + h + 6 + s * 0.8, size: s, anchor: 'end', angle: -45, role })
      else if (names.angle === -90) text({ text: g.name, x: left + x(i) + s * 0.35, y: top + h + 6, size: s, anchor: 'end', angle: -90, role })
      else lines.forEach((line, j) => text({ text: line, x: left + x(i), y: top + h + 6 + s * (1 + j * LINE), size: s, anchor: 'middle', role }))
    }
    if (grouped) {
      const zero = Math.max(axis.min, Math.min(0, axis.max))
      const reach = drawGroupBars(chart, g, slots[i] ?? i, { band, half, y, zero, ink }, v)
      if (reach) v.columns[i] = { x: x(i) - half, y: Math.min(y(reach.high), y(reach.low)) - DOT_RADIUS, width: half * 2, height: Math.abs(y(reach.low) - y(reach.high)) + DOT_RADIUS * 2 }
      return
    }
    if (!s) return
    const values = numbersOf(g.values)
    const box = boxStats(values)!
    const mid = x(i)
    const bounds = errorBounds(chart, values, s)
    const base = y(Math.max(axis.min, Math.min(0, axis.max)))
    if (barLike) {
      const bar = { x: mid - half, y: Math.min(y(s.mean), base), width: half * 2, height: Math.abs(base - y(s.mean)) }
      v.rects.push({ ...bar, fill: kind === 'dots-bars' ? tint(c, 0.55) : c })
    }
    if (kind === 'floating') {
      v.rects.push({ x: mid - half, y: y(box.max), width: half * 2, height: Math.abs(y(box.min) - y(box.max)), fill: c })
      v.lines.push({ x1: mid - half, y1: y(box.median), x2: mid + half, y2: y(box.median), color: ink, width: 1.5 })
    }
    const drawBox = (mid: number, bh: number) => {
      const q1 = y(box.q1)
      const q3 = y(box.q3)
      v.rects.push({ x: mid - bh, y: Math.min(q1, q3), width: bh * 2, height: Math.abs(q1 - q3), fill: tint(c, 0.5) })
      for (const [x1, y1, x2, y2] of [[mid - bh, q3, mid + bh, q3], [mid - bh, q1, mid + bh, q1], [mid - bh, q3, mid - bh, q1], [mid + bh, q3, mid + bh, q1]] as const) v.lines.push({ x1, y1, x2, y2, color: ink, width: 1 })
      v.lines.push({ x1: mid - bh, y1: y(box.median), x2: mid + bh, y2: y(box.median), color: ink, width: 1.5 })
      const capHalf = Math.min(bh * 0.5, 6)
      for (const [from, to, end] of [[q3, y(box.max), y(box.max)], [q1, y(box.min), y(box.min)]] as const) {
        v.lines.push({ x1: mid, y1: from, x2: mid, y2: to, color: ink, width: 1 })
        v.lines.push({ x1: mid - capHalf, y1: end, x2: mid + capHalf, y2: end, color: ink, width: 1 })
      }
    }
    if (kind === 'box' || kind === 'dots-box') drawBox(mid, colHalf)
    if (kind === 'raincloud') {
      const side = horizontal ? -1 : 1
      const profile = profiles[i] ?? []
      if (profile.length > 1) {
        const cloud = profile.map((pt) => ({ x: mid + side * ((colHalf * pt.density) / densest), y: y(pt.value) }))
        v.polygons.push({ points: [{ x: mid, y: y(profile.at(0)?.value ?? box.min) }, ...cloud, { x: mid, y: y(profile.at(-1)?.value ?? box.max) }], fill: tint(c, 0.4), stroke: ink, width: 1 })
      }
      drawBox(mid - side * colHalf * 0.15, colHalf * 0.07)
      const rain = mid - side * colHalf * 0.6
      const offsets = beeswarm(values.map(y), DOT_RADIUS, Math.max(colHalf * 0.38 - DOT_RADIUS, 0))
      values.forEach((value, j) => v.dots.push({ x: rain + (offsets.at(j) ?? 0), y: y(value), r: DOT_RADIUS, fill: c }))
    }
    if (kind === 'violin' || kind === 'dots-violin') {
      const profile = profiles[i] ?? []
      const vh = colHalf
      if (profile.length > 1) {
        const right = profile.map((pt) => ({ x: mid + (vh * pt.density) / densest, y: y(pt.value) }))
        const left = profile.map((pt) => ({ x: mid - (vh * pt.density) / densest, y: y(pt.value) })).reverse()
        v.polygons.push({ points: [...right, ...left], fill: tint(c, 0.4), stroke: ink, width: 1 })
      }
      v.lines.push({ x1: mid - vh * 0.5, y1: y(box.median), x2: mid + vh * 0.5, y2: y(box.median), color: ink, width: 1.5 })
    }
    if (kind === 'scatter') {
      const spread = Math.max(2 * (half - DOT_RADIUS), 0)
      values.forEach((value, j) => v.dots.push({ x: mid + (values.length < 2 ? 0 : (j / (values.length - 1) - 0.5) * spread), y: y(value), r: DOT_RADIUS, fill: c }))
      v.lines.push({ x1: mid - half, y1: y(s.mean), x2: mid + half, y2: y(s.mean), color: ink, width: 1.5 })
    }
    if (kind === 'dots-bars' || kind === 'dots-spread' || kind === 'dots-box' || kind === 'dots-violin') {
      const offsets = beeswarm(values.map(y), DOT_RADIUS, Math.max(colHalf - DOT_RADIUS, 0))
      values.forEach((value, j) => v.dots.push({ x: mid + (offsets.at(j) ?? 0), y: y(value), r: DOT_RADIUS, fill: c }))
      if (kind === 'dots-spread') v.lines.push({ x1: mid - colHalf, y1: y(s.mean), x2: mid + colHalf, y2: y(s.mean), color: ink, width: 1.5 })
    }
    if (kind === 'before-after') values.forEach((value) => v.dots.push({ x: mid, y: y(value), r: DOT_RADIUS, fill: c }))
    if (kind === 'point') v.dots.push({ x: mid, y: y(s.mean), r: DOT_RADIUS + 1, fill: c })
    if (kind === 'line' || kind === 'slope' || kind === 'point') means.push({ x: mid, y: y(s.mean) })
    const spread = usesSpread(kind) ? values : []
    const outward = bounds && barLike ? (chart.errorInside ? [bounds.low, bounds.high] : [s.mean >= 0 ? bounds.high : bounds.low]) : []
    const zero = Math.max(axis.min, Math.min(0, axis.max))
    const low = barLike ? Math.min(zero, s.mean, ...spread, ...outward) : Math.min(bounds?.low ?? s.mean, s.mean, ...spread)
    const high = barLike ? Math.max(zero, s.mean, ...spread, ...outward) : Math.max(bounds?.high ?? s.mean, s.mean, ...spread)
    const pad = kind === 'bar' ? 0 : DOT_RADIUS
    v.columns[i] = { x: mid - colHalf, y: Math.min(y(high), y(low)) - pad, width: colHalf * 2, height: Math.abs(y(low) - y(high)) + pad * 2 }
    if (errorBand) bandEnds[i] = bounds && { x: mid, low: y(bounds.low), high: y(bounds.high) }
    else if (bounds && bounds.high !== bounds.low) {
      const outer = s.mean >= 0 ? bounds.high : bounds.low
      const [from, to] = barLike && !chart.errorInside ? [s.mean, outer] : [bounds.low, bounds.high]
      v.lines.push({ x1: mid, y1: y(to), x2: mid, y2: y(from), color: ink, width: 1 })
      v.lines.push({ x1: mid - cap, y1: y(to), x2: mid + cap, y2: y(to), color: ink, width: 1 })
      if (!barLike || chart.errorInside) v.lines.push({ x1: mid - cap, y1: y(from), x2: mid + cap, y2: y(from), color: ink, width: 1 })
    }
  })
  if (errorBand) v.bands.push(...bandShapes(bandEnds, tint(groupColor(chart, 0), 0.75)))
  if (kind === 'line' || kind === 'slope') {
    const c = groupColor(chart, 0)
    if (means.length > 1) v.polylines.push({ points: means, color: c, width: 1.5 })
    for (const m of means) v.dots.push({ x: m.x, y: m.y, r: DOT_RADIUS, fill: kind === 'slope' ? '#ffffff' : c, ...(kind === 'slope' ? { stroke: c } : {}) })
  }
  if (comboLine && combo) {
    const points: { x: number; y: number }[] = []
    comboLine.groups.forEach((g, i) => {
      const all = numbersOf(g.values)
      const values = log && !ownAxis ? all.filter((value) => value > 0) : all
      const s = stats(values)
      if (!s) return
      const mid = x(i)
      const bounds = errorBounds(comboLine, values, s)
      if (bounds && bounds.high !== bounds.low) {
        const [lo, hi] = [lineY(bounds.low), lineY(bounds.high)]
        v.lines.push({ x1: mid, y1: hi, x2: mid, y2: lo, color: combo.color, width: 1 })
        for (const end of [hi, lo]) v.lines.push({ x1: mid - cap, y1: end, x2: mid + cap, y2: end, color: combo.color, width: 1 })
      }
      points.push({ x: mid, y: lineY(s.mean) })
    })
    if (points.length > 1) v.polylines.push({ points, color: combo.color, width: 1.5 })
    for (const p of points) v.dots.push({ x: p.x, y: p.y, r: DOT_RADIUS, fill: combo.color })
  }
  if (kind === 'before-after') {
    const link = tint(ink, 0.45)
    for (let r = 0; r < rowCount(chart); r++) {
      let run: { x: number; y: number }[] = []
      const flush = () => {
        if (run.length > 1) v.polylines.push({ points: run, color: link, width: 1 })
        run = []
      }
      chart.groups.forEach((g, i) => {
        const value = g.values[r]
        if (value === null || value === undefined || !Number.isFinite(value)) flush()
        else run.push({ x: x(i), y: y(value) })
      })
      flush()
    }
  }

  for (const b of brackets) {
    const by = -(b.row + 0.35) * rowStep
    const drop = size * FOOT_DROP
    const x1 = foot(b.a)
    const x2 = foot(b.b)
    const middle = (x1 + x2) / 2
    if (b.a !== b.b) {
      v.lines.push({ x1, y1: by + drop, x2: x1, y2: by, color: ink, width: 1 })
      v.lines.push({ x1, y1: by, x2, y2: by, color: ink, width: 1 })
      v.lines.push({ x1: x2, y1: by, x2, y2: by + drop, color: ink, width: 1 })
      if (chart.coloredBrackets) for (const [footX, group] of [[x1, b.ga], [x2, b.gb]] as const) v.dots.push({ x: footX, y: by + drop + size * FOOT_DOT, r: size * FOOT_DOT, fill: grouped ? groupColor(chart, group % k) : barColor(group), stroke: '#ffffff' })
    }
    starTexts.push({ text: stars(b.p), x: middle, y: by })
  }

  if (scale) cutAtGap(v, valueLen - scale.gap.end, valueLen - scale.gap.start, size, ink)

  const map = (px: number, py: number) => (horizontal ? { x: left + valueLen - py, y: top + px } : { x: left + px, y: top + py })
  const onPage = (r: { x: number; y: number; width: number; height: number }) => {
    const a = map(r.x, r.y)
    const b = map(r.x + r.width, r.y + r.height)
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) }
  }
  for (const r of v.rects) d.rects.push({ ...onPage(r), fill: r.fill })
  for (const l of v.lines) {
    const a = map(l.x1, l.y1)
    const b = map(l.x2, l.y2)
    d.lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: l.color, width: l.width })
  }
  for (const p of v.polylines) d.polylines.push({ ...p, points: p.points.map((pt) => map(pt.x, pt.y)) })
  for (const g of v.polygons) d.polygons.push({ ...g, points: g.points.map((pt) => map(pt.x, pt.y)) })
  if (v.bands.length) d.bands = v.bands.map((b) => ({ ...b, points: b.points.map((pt) => map(pt.x, pt.y)) }))
  for (const dot of v.dots) d.dots.push({ ...dot, ...map(dot.x, dot.y) })
  v.columns.forEach((c, i) => (d.columns[i] = c && onPage(c)))
  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || ref.value < axis.min || ref.value > axis.max || (log && ref.value <= 0) || (brk && ref.value > brk.from && ref.value < brk.to)) return
    const dash = ref.style === 'dashed' ? DASHES.dashed : undefined
    const along = y(ref.value)
    const line = horizontal ? { x1: left + valueLen - along, y1: top, x2: left + valueLen - along, y2: top + h } : { x1: left, y1: top + along, x2: left + w, y2: top + along }
    d.lines.push({ ...line, color: ink, width: 1, ...(dash ? { dash } : {}) })
    const name = ref.label.trim()
    if (!name) return
    const role = { kind: 'reference', index: i } as const
    const s = size - 1
    if (horizontal) text({ text: name, x: line.x1 + 3, y: top + s, size: s, anchor: 'start', role })
    else text({ text: name, x: left + w - 2, y: top + along - 3, size: s, anchor: 'end', role })
  })
  for (const t of starTexts) {
    const at = map(t.x, t.y)
    if (horizontal) text({ text: t.text, x: at.x + size * LABEL_SIDE, y: at.y + size * 0.35, anchor: 'start', role: { kind: 'stats' } })
    else text({ text: t.text, x: at.x, y: at.y - size * LABEL_LIFT, anchor: 'middle', role: { kind: 'stats' } })
  }

  if (chart.legend)
    legendItems.forEach((item, i) => {
      const ls = legendSize
      const column = Math.floor(i / legendPerColumn)
      const ly = overPlot + ls * 0.6 + (i % legendPerColumn) * ls * 1.6
      const lx = chart.width - legendWidth + column * legendItemWidth
      if (item.mark === 'line') {
        d.lines.push({ x1: lx - ls * 0.1, y1: ly, x2: lx + ls * 0.9, y2: ly, color: item.color, width: 1.5 })
        d.dots.push({ x: lx + ls * 0.4, y: ly, r: Math.min(DOT_RADIUS, ls * 0.3), fill: item.color })
      } else d.rects.push({ x: lx, y: ly - ls * 0.4, width: ls * 0.8, height: ls * 0.8, fill: item.color })
      text({ text: item.name, x: lx + ls * 1.3, y: ly + ls * 0.35, size: ls, anchor: 'start', role: { kind: 'legend' } })
    })

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : top + h + axisBottom + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))
  return { ...d, plot: { left, top, width: w, height: h, band }, horizontal, crowded }
}

export function heightToFit(chart: ChartData, measure: Measure, maxHeight: number): number | undefined {
  if (isHorizontal(chart.kind) || maxHeight <= chart.height || !drawChart(chart, measure).crowded) return undefined
  if (drawChart({ ...chart, height: maxHeight }, measure).crowded) return maxHeight
  let low = chart.height
  let high = maxHeight
  while (high - low > 1) {
    const mid = (low + high) / 2
    if (drawChart({ ...chart, height: mid }, measure).crowded) low = mid
    else high = mid
  }
  return Math.ceil(high)
}

export const textLeft = (t: ChartText, width: number) => (t.anchor === 'start' ? t.x : t.anchor === 'middle' ? t.x - width / 2 : t.x - width)

export function textBox(t: ChartText, measure: Measure): { x: number; y: number; width: number; height: number } {
  const width = scriptMeasure(measure)(t.text, t.size, t.font, t.bold)
  if (t.rotate) return { x: t.x - t.size * 0.9, y: t.y - width / 2, width: t.size * 1.4, height: width }
  if (t.angle) {
    const a = (t.angle * Math.PI) / 180
    const x0 = textLeft(t, width) - t.x
    const corners = [[x0, -t.size], [x0 + width, -t.size], [x0, t.size * 0.3], [x0 + width, t.size * 0.3]].map(([cx = 0, cy = 0]) => ({ x: t.x + cx * Math.cos(a) - cy * Math.sin(a), y: t.y + cx * Math.sin(a) + cy * Math.cos(a) }))
    const xs = corners.map((c) => c.x)
    const ys = corners.map((c) => c.y)
    return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
  }
  return { x: textLeft(t, width), y: t.y - t.size, width, height: t.size * 1.3 }
}

export const sameRole = (a: TextRole, b: TextRole): boolean => a.kind === b.kind && (!('index' in a) || !('index' in b) || a.index === b.index)

export const isPickableRole = (role: TextRole): boolean => role.kind !== 'tick' && role.kind !== 'stats' && role.kind !== 'reference'

export function withGroupColor(chart: ChartData, index: number, color: string): string[] {
  const colors = [...chart.colors]
  for (let i = colors.length; i <= index; i++) colors[i] = groupColor(chart, i)
  colors[index] = color
  return colors
}

const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const n = (value: number) => String(Math.round(value * 100) / 100)

export function chartSvg(chart: ChartData, plainMeasure: Measure = roughMeasure, origin = { x: 0, y: 0 }): string[] {
  const measure = scriptMeasure(plainMeasure)
  const d = drawChart(chart, measure)
  const x = (value: number) => n(value + origin.x)
  const y = (value: number) => n(value + origin.y)
  const out: string[] = []
  const line = (l: ChartLine) =>
    `<line x1="${x(l.x1)}" y1="${y(l.y1)}" x2="${x(l.x2)}" y2="${y(l.y2)}" stroke="${l.color}" stroke-width="${n(l.width)}" stroke-linecap="${l.dash ? 'butt' : 'square'}"${l.dash ? ` stroke-dasharray="${l.dash.join(' ')}"` : ''} />\n`
  for (const l of d.gridLines) out.push(line(l))
  for (const r of d.rects) out.push(`<rect x="${x(r.x)}" y="${y(r.y)}" width="${n(r.width)}" height="${n(r.height)}" fill="${r.fill}" />\n`)
  for (const band of d.bands ?? []) out.push(`<polygon points="${band.points.map((pt) => `${x(pt.x)},${y(pt.y)}`).join(' ')}" fill="${band.fill}" stroke="none" />\n`)
  for (const g of d.polygons) out.push(`<polygon points="${g.points.map((pt) => `${x(pt.x)},${y(pt.y)}`).join(' ')}" fill="${g.fill}" stroke="${g.stroke}" stroke-width="${n(g.width)}" stroke-linejoin="round" />\n`)
  for (const p of d.polylines) out.push(`<polyline points="${p.points.map((pt) => `${x(pt.x)},${y(pt.y)}`).join(' ')}" fill="none" stroke="${p.color}" stroke-width="${n(p.width)}" stroke-linejoin="round"${p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : ''} />\n`)
  for (const l of d.lines) out.push(line(l))
  for (const dot of d.dots) {
    const stroke = dot.stroke ? ` stroke="${dot.stroke}"` : ''
    const corners = dotCorners(dot)
    out.push(corners ? `<polygon points="${corners.map((pt) => `${x(pt.x)},${y(pt.y)}`).join(' ')}" fill="${dot.fill}"${stroke} stroke-linejoin="round" />\n` : `<circle cx="${x(dot.x)}" cy="${y(dot.y)}" r="${n(dot.r)}" fill="${dot.fill}"${stroke} />\n`)
  }
  for (const t of d.texts) {
    const width = measure(t.text, t.size, t.font, t.bold)
    const weight = t.bold ? ` font-weight="${TITLE_WEIGHT}"` : ''
    const text = (tx: number, ty: number) => `<text x="${n(tx)}" y="${n(ty)}" font-family="${escapeXml(t.font)}" font-size="${n(t.size)}"${weight} fill="${t.color}" xml:space="preserve">${scriptSpans(t.text, t.size, ty) ?? escapeXml(t.text)}</text>`
    if (t.rotate) out.push(`<g transform="translate(${x(t.x)} ${y(t.y)}) rotate(-90)">${text(-width / 2, t.size * 0.35)}</g>\n`)
    else if (t.angle) out.push(`<g transform="translate(${x(t.x)} ${y(t.y)}) rotate(${n(t.angle)})">${text(textLeft(t, width) - t.x, 0)}</g>\n`)
    else out.push(`${text(textLeft(t, width) + origin.x, t.y + origin.y)}\n`)
  }
  return out
}
