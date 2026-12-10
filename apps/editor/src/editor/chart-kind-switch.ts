import { hasXColumn, isStackedArea, isXy, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import type { ChartData, ChartGroup } from './chart-model'
import { rowCount } from './chart-model'
import { presetStart } from './chart-xy-presets'

const TITLED_PRESETS: ChartKind[] = ['volcano', 'manhattan', 'bland-altman']

export function applyChartChange(current: ChartData, patch: Partial<ChartData>): ChartData {
  const merged = { ...current, ...patch }
  return patch.kind !== undefined && patch.kind !== current.kind ? kindSwitched(merged, current.kind) : merged
}

export function kindSwitched(chart: ChartData, from: ChartKind): ChartData {
  let next = chart
  if (hasXColumn(from) && !hasXColumn(chart.kind)) next = setXAside(next)
  else if (!hasXColumn(from) && hasXColumn(chart.kind)) next = restoreX(next)
  if (TITLED_PRESETS.includes(from) && isXy(chart.kind)) next = columnTitles(next, from)
  return next
}

function setXAside(chart: ChartData): ChartData {
  const [x, ...rest] = chart.groups
  if (!x) return chart
  return { ...chart, groups: rest, xAside: x }
}

function restoreX(chart: ChartData): ChartData {
  const { xAside, ...rest } = chart
  if (xAside) return { ...rest, groups: [xAside, ...chart.groups] }
  if (!isStackedArea(chart.kind) || !chart.groups.length) return chart
  const rows = Math.max(rowCount(chart), 1)
  const copies = rows === 1 ? 2 : 1
  const x: ChartGroup = { name: 'x', values: Array.from({ length: rows * copies }, (_, i) => i + 1) }
  const layers = chart.groups.map((g): ChartGroup => {
    const column = Array.from({ length: rows }, (_, i) => g.values[i] ?? null)
    return { ...g, values: copies === 2 ? [...column, ...column] : column }
  })
  return { ...rest, groups: [x, ...layers] }
}

function columnTitles(chart: ChartData, from: ChartKind): ChartData {
  const own = presetStart(from)
  const [xColumn, yColumn] = chart.groups
  let next = chart
  const titleStyles = (role: 'xTitle' | 'yTitle') => {
    const kept = { ...next.textStyles }
    delete kept[role]
    return Object.keys(kept).length ? kept : undefined
  }
  if (xColumn && next.xTitle === own.xTitle && xColumn.name !== next.xTitle) next = { ...next, xTitle: xColumn.name, textStyles: titleStyles('xTitle') }
  if (yColumn && next.yTitle === own.yTitle && yColumn.name !== next.yTitle) next = { ...next, yTitle: yColumn.name, textStyles: titleStyles('yTitle') }
  return next
}
