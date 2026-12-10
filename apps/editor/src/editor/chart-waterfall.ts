import { isGrouped, isStacked, uprightKind, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import { cellValues, stackParts, subgroupCount } from './chart-grouped'
import { stats, type ChartData, type ChartGroup } from './chart-model'

export type BarOrder = 'entered' | 'high' | 'low'

export const sortsBars = (kind: ChartKind) => ['bar', 'dots-bars', 'bar-grouped', 'bar-stacked'].includes(uprightKind(kind))

export const colorsByLines = (kind: ChartKind) => ['bar', 'dots-bars'].includes(uprightKind(kind))

export const byLines = (chart: Pick<ChartData, 'kind' | 'lineColors' | 'referenceLines'>) =>
  !!chart.lineColors && colorsByLines(chart.kind) && (chart.referenceLines ?? []).some((r) => Number.isFinite(r.value))

export function barHeight(chart: ChartData, g: ChartGroup): number | undefined {
  if (isStacked(chart.kind)) {
    const parts = stackParts(chart, g).filter((p) => p !== undefined)
    if (parts.length === 0) return undefined
    const top = Math.max(...parts.map((p) => Math.max(p.from, p.to)))
    return top > 0 ? top : Math.min(...parts.map((p) => Math.min(p.from, p.to)))
  }
  if (isGrouped(chart.kind)) {
    for (let j = 0; j < subgroupCount(chart); j++) {
      const s = stats(cellValues(g, j))
      if (s) return s.mean
    }
    return undefined
  }
  return stats(g.values)?.mean
}

export function barSlots(chart: ChartData): number[] {
  const order = sortsBars(chart.kind) ? (chart.sortBars ?? 'entered') : 'entered'
  const indices = chart.groups.map((_, i) => i)
  if (order === 'entered') return indices
  const heights = chart.groups.map((g) => barHeight(chart, g))
  const sign = order === 'high' ? -1 : 1
  const sorted = [...indices].sort((a, b) => {
    const ha = heights[a]
    const hb = heights[b]
    if (ha === undefined || hb === undefined) return (ha === undefined ? 1 : 0) - (hb === undefined ? 1 : 0) || a - b
    const tie = Math.abs(ha - hb) <= 1e-9 * Math.max(1, Math.abs(ha), Math.abs(hb))
    return (tie ? 0 : sign * (ha - hb)) || a - b
  })
  const slots = indices.map(() => 0)
  sorted.forEach((group, slot) => (slots[group] = slot))
  return slots
}

export function bandEdges(chart: Pick<ChartData, 'referenceLines'>): number[] {
  return [...new Set((chart.referenceLines ?? []).map((r) => r.value).filter((v) => Number.isFinite(v)))].sort((a, b) => b - a)
}

export function bandOf(edges: number[], value: number): number {
  let band = 0
  for (const edge of edges) {
    const above = edge >= 0 ? value >= edge : value > edge
    if (above) break
    band++
  }
  return band
}

export function bandNames(edges: number[], format: (value: number) => string = (v) => String(Number(v.toPrecision(6)))): string[] {
  if (edges.length === 0) return []
  const names = [`≥ ${format(edges[0] ?? 0)}`]
  for (let i = 1; i < edges.length; i++) names.push(`${format(edges[i] ?? 0)} to ${format(edges[i - 1] ?? 0)}`)
  names.push(`≤ ${format(edges.at(-1)!)}`)
  return names.map((name) => name.replace(/-/g, '−'))
}
