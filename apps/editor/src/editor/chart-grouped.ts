import { isGrouped, isStacked, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import type { ChartLine } from './chart-axis-style'
import { beeswarm, tint } from './chart-distribution'
import { DOT_RADIUS, errorBounds, groupColor, respreadGradient, stats, type ChartData, type ChartDot, type ChartGroup } from './chart-model'
import type { StatTest } from './chart-stats'

export type GroupedSettings = {
  dots: boolean
  percent: boolean
}

export const GROUPED_DEFAULTS: GroupedSettings = { dots: true, percent: false }

export const groupedOf = (chart: Pick<ChartData, 'grouped'>): GroupedSettings => ({ ...GROUPED_DEFAULTS, ...chart.grouped })

export const subgroupCount = (chart: Pick<ChartData, 'groups' | 'subgroups'>): number =>
  Math.max(1, chart.subgroups?.length ?? 0, ...chart.groups.map((g) => (g.sets?.length ?? 0) + 1))

export const coloredCount = (chart: Pick<ChartData, 'kind' | 'groups' | 'subgroups'>) => (isGrouped(chart.kind) ? subgroupCount(chart) : chart.groups.length)

export const defaultSubgroupName = (j: number) => `Set ${j + 1}`

export const subgroupNames = (chart: Pick<ChartData, 'groups' | 'subgroups'>): string[] =>
  Array.from({ length: subgroupCount(chart) }, (_, j) => chart.subgroups?.[j] ?? defaultSubgroupName(j))

export const subgroupLabel = (chart: Pick<ChartData, 'groups' | 'subgroups'>, j: number) => subgroupNames(chart)[j]?.trim() || defaultSubgroupName(j)

export const cellValues = (g: ChartGroup, j: number): (number | null)[] => (j === 0 ? g.values : (g.sets?.[j - 1] ?? []))

export const groupedCells = (chart: Pick<ChartData, 'groups' | 'subgroups'>): (number | null)[][][] => {
  const k = subgroupCount(chart)
  return chart.groups.map((g) => Array.from({ length: k }, (_, j) => cellValues(g, j)))
}

function withCell(g: ChartGroup, j: number, values: (number | null)[]): ChartGroup {
  if (j === 0) return { ...g, values }
  const sets = [...(g.sets ?? [])]
  while (sets.length < j - 1) sets.push([])
  sets[j - 1] = values
  return { ...g, sets }
}

export function setCellValue(chart: ChartData, j: number, c: number, r: number, value: number | null): ChartData {
  const g = chart.groups[c]
  if (!g) return chart
  const values = [...cellValues(g, j)]
  while (values.length <= r) values.push(null)
  values[r] = value
  return { ...chart, groups: chart.groups.map((group, i) => (i === c ? withCell(group, j, values) : group)) }
}

export function pasteIntoCell(chart: ChartData, j: number, rows: (number | null)[][], at: { r: number; c: number }): ChartData {
  let next = chart
  rows.forEach((row, dr) =>
    row.forEach((value, dc) => {
      if (at.c + dc < chart.groups.length) next = setCellValue(next, j, at.c + dc, at.r + dr, value)
    }),
  )
  return next
}

export const renameSubgroup = (chart: ChartData, j: number, name: string): ChartData => ({ ...chart, subgroups: subgroupNames(chart).map((old, i) => (i === j ? name : old)) })

export function addSubgroup(chart: ChartData): ChartData {
  const names = subgroupNames(chart)
  return respreadGradient(chart, { ...chart, subgroups: [...names, defaultSubgroupName(names.length)] })
}

export function removeSubgroup(chart: ChartData, j: number): ChartData {
  const k = subgroupCount(chart)
  if (k < 2 || j < 0 || j >= k) return chart
  const colors = Array.from({ length: k }, (_, i) => groupColor(chart, i))
  const gone = colors.splice(j, 1)
  const groups = chart.groups.map((g) => {
    const cells = Array.from({ length: k }, (_, i) => cellValues(g, i)).filter((_, i) => i !== j)
    const [first = [], ...rest] = cells
    const next: ChartGroup = { ...g, values: first, sets: rest }
    if (rest.length === 0) delete next.sets
    return next
  })
  return respreadGradient(chart, { ...chart, groups, subgroups: subgroupNames(chart).filter((_, i) => i !== j), colors: [...colors, ...chart.colors.slice(k), ...gone] })
}

export function groupedStart(): Pick<ChartData, 'groups' | 'subgroups' | 'legend' | 'yTitle'> {
  return {
    groups: [
      { name: 'Control', values: [1.0, 1.2, 0.9, 1.1], sets: [[1.1, 0.9, 1.0, 1.2]] },
      { name: 'Drug A', values: [2.1, 2.5, 1.8, 2.3], sets: [[1.3, 1.5, 1.2, 1.6]] },
      { name: 'Drug B', values: [1.6, 1.4, 1.9, 1.7], sets: [[1.5, 1.8, 1.4, 1.6]] },
    ],
    subgroups: ['WT', 'KO'],
    legend: true,
    yTitle: 'Fold change',
  }
}

export function stackedStart(): Pick<ChartData, 'groups' | 'subgroups' | 'legend' | 'yTitle' | 'yUnit'> {
  return {
    groups: [
      { name: 'Control', values: [52, 55, 50], sets: [[30, 28, 31], [18, 17, 19]] },
      { name: 'Drug A', values: [70, 68, 72], sets: [[15, 17, 14], [15, 15, 14]] },
      { name: 'Drug B', values: [40, 43, 38], sets: [[25, 24, 27], [35, 33, 35]] },
    ],
    subgroups: ['G1', 'S', 'G2/M'],
    legend: true,
    yTitle: 'Cells',
    yUnit: '%',
  }
}

export const isPercent = (chart: Pick<ChartData, 'kind' | 'grouped'>) => isStacked(chart.kind) && groupedOf(chart).percent

export const showsErrorBars = (chart: Pick<ChartData, 'kind' | 'grouped'>) => !isPercent(chart)

const SEPARATORS = [' · ', ' | ', ' / ', ' - ', ' – ', ': ', '_', '|', '/', '-', ' ']

function splitName(name: string, separator: string): [string, string] | undefined {
  if (separator === '()') {
    const [, group = '', sub = ''] = /^(.+?)\s*\((.+)\)$/.exec(name.trim()) ?? []
    return group.trim() && sub.trim() ? [group.trim(), sub.trim()] : undefined
  }
  const at = name.trim().lastIndexOf(separator)
  if (at <= 0) return undefined
  const group = name.trim().slice(0, at).trim()
  const sub = name.trim().slice(at + separator.length).trim()
  return group && sub ? [group, sub] : undefined
}

export function columnsAsGrouped(columns: ChartGroup[]): Pick<ChartData, 'groups' | 'subgroups'> | undefined {
  for (const separator of ['()', ...SEPARATORS]) {
    const parts = columns.flatMap((c) => {
      const split = splitName(c.name, separator)
      return split ? [{ group: split[0], sub: split[1], values: c.values.filter((v) => v !== null) }] : []
    })
    if (parts.length < columns.length) continue
    const groups = [...new Set(parts.map((p) => p.group))]
    const subgroups = [...new Set(parts.map((p) => p.sub))]
    if (groups.length < 2 || subgroups.length < 2) continue
    const cell = (group: string, sub: string) => parts.filter((p) => p.group === group && p.sub === sub).flatMap((p) => p.values)
    return {
      subgroups,
      groups: groups.map((name) => {
        const [first = [], ...rest] = subgroups.map((sub) => cell(name, sub))
        return { name, values: first, sets: rest }
      }),
    }
  }
  return undefined
}

export function intoGrouped(chart: Pick<ChartData, 'kind'>, groups: ChartGroup[]): Pick<ChartData, 'groups'> & Partial<Pick<ChartData, 'subgroups'>> {
  if (!isGrouped(chart.kind) || groups.some((g) => g.sets?.length)) return { groups }
  return columnsAsGrouped(groups) ?? { groups }
}

export function testFor(kind: ChartKind, test: StatTest): StatTest {
  if (isStacked(kind)) return 'none'
  if (isGrouped(kind)) return test === 'twoway' ? 'twoway' : 'none'
  return test === 'twoway' ? 'none' : test
}

export const offersTest = (kind: ChartKind, test: StatTest) => test === 'none' || testFor(kind, test) === test

export const cellIndex = (k: number, group: number, sub: number) => group * k + sub

export function cellMiddle(band: number, half: number, k: number, index: number): number {
  const group = Math.floor(index / k)
  const sub = index % k
  return band * (group + 0.5) - half + ((sub + 0.5) * 2 * half) / k
}

type Shapes = { rects: { x: number; y: number; width: number; height: number; fill: string }[]; lines: ChartLine[]; dots: ChartDot[] }

export function drawGroupBars(
  chart: ChartData,
  g: ChartGroup,
  i: number,
  at: { band: number; half: number; y: (value: number) => number; zero: number; ink: string },
  out: Shapes,
): { low: number; high: number } | undefined {
  if (isStacked(chart.kind)) return drawStackedBar(chart, g, i, at, out)
  const k = subgroupCount(chart)
  const { dots } = groupedOf(chart)
  const width = (2 * at.half) / k
  const cap = Math.min(width * 0.25, 6)
  const base = at.y(at.zero)
  let low = Infinity
  let high = -Infinity
  for (let j = 0; j < k; j++) {
    const values = cellValues(g, j).filter((v): v is number => v !== null && Number.isFinite(v))
    const s = stats(values)
    if (!s) continue
    const color = groupColor(chart, j)
    const mid = cellMiddle(at.band, at.half, k, cellIndex(k, i, j))
    out.rects.push({ x: mid - width / 2, y: Math.min(at.y(s.mean), base), width, height: Math.abs(base - at.y(s.mean)), fill: dots ? tint(color, 0.55) : color })
    const bounds = errorBounds(chart, values, s)
    const outer = bounds ? (s.mean >= 0 ? bounds.high : bounds.low) : s.mean
    if (bounds && bounds.high !== bounds.low) {
      const [from, to] = chart.errorInside ? [bounds.low, bounds.high] : [s.mean, outer]
      out.lines.push({ x1: mid, y1: at.y(to), x2: mid, y2: at.y(from), color: at.ink, width: 1 })
      out.lines.push({ x1: mid - cap, y1: at.y(to), x2: mid + cap, y2: at.y(to), color: at.ink, width: 1 })
      if (chart.errorInside) out.lines.push({ x1: mid - cap, y1: at.y(from), x2: mid + cap, y2: at.y(from), color: at.ink, width: 1 })
    }
    if (dots) {
      const r = Math.min(DOT_RADIUS, Math.max(width / 5, 1.2))
      const offsets = beeswarm(values.map(at.y), r, Math.max(width / 2 - r, 0))
      values.forEach((value, n) => out.dots.push({ x: mid + (offsets.at(n) ?? 0), y: at.y(value), r, fill: color }))
    }
    const reach = [s.mean, at.zero, ...(bounds ? (chart.errorInside ? [bounds.low, bounds.high] : [outer]) : []), ...(dots ? values : [])]
    low = Math.min(low, ...reach)
    high = Math.max(high, ...reach)
  }
  return Number.isFinite(low) ? { low, high } : undefined
}

export function stackParts(chart: ChartData, g: ChartGroup): ({ from: number; to: number; reach: number } | undefined)[] {
  const k = subgroupCount(chart)
  const percent = isPercent(chart)
  const parts = Array.from({ length: k }, (_, j) => {
    const values = cellValues(g, j).filter((v): v is number => v !== null && Number.isFinite(v))
    const s = stats(values)
    return s && { mean: s.mean, bounds: percent ? undefined : errorBounds(chart, values, s) }
  })
  const total = parts.reduce((sum, p) => sum + Math.max(p?.mean ?? 0, 0), 0)
  let up = 0
  let down = 0
  return parts.map((p) => {
    if (!p) return undefined
    const size = percent ? (total > 0 ? (Math.max(p.mean, 0) / total) * 100 : 0) : p.mean
    const from = size >= 0 ? up : down
    const to = from + size
    if (size >= 0) up = to
    else down = to
    const reach = p.bounds ? to + (size >= 0 ? p.bounds.high - p.mean : p.bounds.low - p.mean) : to
    return { from, to, reach }
  })
}

function drawStackedBar(chart: ChartData, g: ChartGroup, i: number, at: { band: number; half: number; y: (value: number) => number; zero: number; ink: string }, out: Shapes): { low: number; high: number } | undefined {
  const mid = at.band * (i + 0.5)
  const cap = Math.min(at.half * 0.5, 6)
  const parts = stackParts(chart, g)
  let low = Infinity
  let high = -Infinity
  parts.forEach((part, j) => {
    if (!part) return
    const [a, b] = [at.y(part.from), at.y(part.to)]
    out.rects.push({ x: mid - at.half, y: Math.min(a, b), width: at.half * 2, height: Math.abs(a - b), fill: groupColor(chart, j) })
    if (part.reach !== part.to) {
      out.lines.push({ x1: mid, y1: at.y(part.reach), x2: mid, y2: b, color: at.ink, width: 1 })
      out.lines.push({ x1: mid - cap, y1: at.y(part.reach), x2: mid + cap, y2: at.y(part.reach), color: at.ink, width: 1 })
    }
    low = Math.min(low, part.from, part.to, part.reach)
    high = Math.max(high, part.from, part.to, part.reach)
  })
  return Number.isFinite(low) ? { low: Math.min(low, at.zero), high: Math.max(high, at.zero) } : undefined
}

export function groupedSpans(chart: ChartData): number[] {
  if (isStacked(chart.kind)) return chart.groups.flatMap((g) => stackParts(chart, g).flatMap((p) => (p ? [p.from, p.to, p.reach] : [])))
  const k = subgroupCount(chart)
  const { dots } = groupedOf(chart)
  return chart.groups.flatMap((g) =>
    Array.from({ length: k }, (_, j) => {
      const values = cellValues(g, j).filter((v): v is number => v !== null && Number.isFinite(v))
      const s = stats(values)
      if (!s) return []
      const bounds = errorBounds(chart, values, s)
      const ends = bounds ? (chart.errorInside ? [bounds.low, bounds.high] : [s.mean >= 0 ? bounds.high : bounds.low]) : []
      return [s.mean, ...ends, ...(dots ? values : [])]
    }).flat(),
  )
}
