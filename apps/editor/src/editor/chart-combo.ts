import { uprightKind, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import type { ChartData, ChartGroup } from './chart-model'

export type ComboLine = {
  title: string
  unit: string
  rightAxis: boolean
  min: number | null
  max: number | null
  color: string
}

export const COMBO_DEFAULTS: ComboLine = { title: 'Line', unit: '', rightAxis: true, min: null, max: null, color: '#000000' }

export const isCombo = (kind: ChartKind) => uprightKind(kind) === 'bar-line'

export const comboOf = (chart: Pick<ChartData, 'combo'>): ComboLine => ({ ...COMBO_DEFAULTS, ...chart.combo })

export const lineLabel = (combo: ComboLine) => (combo.unit.trim() ? `${combo.title} (${combo.unit.trim()})`.trim() : combo.title)

export function lineChart(chart: ChartData): ChartData {
  const combo = comboOf(chart)
  const own = combo.rightAxis
  return {
    ...chart,
    kind: 'line',
    groups: chart.groups.map((g) => ({ name: g.name, values: g.line ?? [] })),
    yMin: own ? combo.min : chart.yMin,
    yMax: own ? combo.max : chart.yMax,
    referenceLines: own ? [] : chart.referenceLines,
    yScale: own ? 'linear' : chart.yScale,
  }
}

export function comboStart(): Pick<ChartData, 'groups' | 'yTitle' | 'combo' | 'colors'> {
  return {
    groups: [
      { name: 'Control', values: [1.0, 1.2, 0.9, 1.1], line: [96, 94, 95, 97] },
      { name: 'Drug A', values: [2.1, 2.5, 1.8, 2.3], line: [80, 84, 81, 83] },
      { name: 'Drug B', values: [1.6, 1.4, 1.9, 1.7], line: [87, 90, 88, 89] },
    ],
    yTitle: 'Fold change',
    combo: { ...COMBO_DEFAULTS, title: 'Viability', unit: '%' },
    colors: Array.from({ length: 8 }, () => '#56B4E9'),
  }
}

const lineOf = (g: ChartGroup) => g.line ?? []

export const lineRowCount = (chart: Pick<ChartData, 'groups'>) => Math.max(1, ...chart.groups.map((g) => lineOf(g).length))

export function setLineValue(chart: ChartData, c: number, r: number, value: number | null): ChartData {
  return {
    ...chart,
    groups: chart.groups.map((g, i) => {
      if (i !== c) return g
      const line = [...lineOf(g)]
      while (line.length <= r) line.push(null)
      line[r] = value
      return { ...g, line }
    }),
  }
}

export function addLineRow(chart: ChartData): ChartData {
  const rows = lineRowCount(chart)
  return { ...chart, groups: chart.groups.map((g) => ({ ...g, line: [...lineOf(g), ...Array<null>(rows - lineOf(g).length + 1).fill(null)] })) }
}

export function pasteIntoLine(chart: ChartData, rows: (number | null)[][], at: { r: number; c: number }): ChartData {
  let next = chart
  rows.forEach((row, dr) => row.forEach((value, dc) => {
    if (at.c + dc < chart.groups.length) next = setLineValue(next, at.c + dc, at.r + dr, value)
  }))
  return next
}
