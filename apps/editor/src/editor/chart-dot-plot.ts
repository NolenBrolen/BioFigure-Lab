import type { ColorScaleId } from '@biofigure-lab/ui/lib/color-scales'

import { colorScale } from './chart-color-scale'
import { rowName } from './chart-heatmap'
import type { ChartData } from './chart-model'
import { plainSeries, sizeScale, type XyAxis, type XyPoint, type XyScene } from './chart-xy'

export type DotPlotSettings = {
  paired: boolean
  scale: ColorScaleId
  color: string
  sizeTitle: string
  colorTitle: string
}

export const DOT_PLOT_DEFAULTS: DotPlotSettings = {
  paired: true,
  scale: 'viridis',
  color: '#0072B2',
  sizeTitle: '% expressing',
  colorTitle: 'Mean expression',
}

export const dotPlotSettings = (chart: Pick<ChartData, 'dotPlot'>): DotPlotSettings => ({ ...DOT_PLOT_DEFAULTS, ...chart.dotPlot })

export function dotPlotColumns(chart: ChartData): { name: string; size: number; color?: number }[] {
  const { paired } = dotPlotSettings(chart)
  const step = paired ? 2 : 1
  const out: { name: string; size: number; color?: number }[] = []
  for (let g = 0; g < chart.groups.length; g += step) {
    const color = paired && g + 1 < chart.groups.length ? g + 1 : undefined
    out.push({ name: chart.groups[g]?.name.trim() || `Column ${out.length + 1}`, size: g, ...(color !== undefined ? { color } : {}) })
  }
  return out
}

const namedAxis = (names: string[]): XyAxis => ({ min: 0.5, max: names.length + 0.5, ticks: names.map((_, i) => i + 1), log: false, names })

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function dotPlotScene(chart: ChartData): XyScene {
  const s = dotPlotSettings(chart)
  const columns = dotPlotColumns(chart)
  const rows = Math.max(chart.rowNames?.length ?? 0, ...chart.groups.map((g) => g.values.length), 0)
  const sizes: number[] = []
  const colors: number[] = []
  const series = columns.map((column, k) => {
    const points: XyPoint[] = []
    for (let r = 0; r < rows; r++) {
      const size = chart.groups[column.size]?.values[r]
      if (!finite(size)) continue
      const value = column.color === undefined ? undefined : chart.groups[column.color]?.values[r]
      sizes.push(size)
      if (finite(value)) colors.push(value)
      points.push({ x: k + 1, y: rows - r, row: r, size, value: finite(value) ? value : null })
    }
    return plainSeries(column.name, s.color, points)
  })
  const size = sizeScale(sizes, s.sizeTitle.trim())
  const scale = colors.length ? colorScale({ scale: s.scale, min: null, max: null, center: 0, symmetric: true }, colors) : undefined
  return {
    series,
    fits: [],
    x: { log: false, min: null, max: null, named: namedAxis(columns.map((c) => c.name)), tilt: true },
    y: { log: false, min: null, max: null, named: namedAxis(Array.from({ length: rows }, (_, i) => rowName(chart, rows - 1 - i))) },
    across: [],
    upright: [],
    names: [],
    notes: [],
    legend: false,
    thin: false,
    identityLine: false,
    cells: { x: Math.max(1, columns.length), y: Math.max(1, rows) },
    ...(size ? { sizeBy: size } : {}),
    ...(scale ? { colorBy: { scale, column: -1, title: s.colorTitle.trim() } } : {}),
  }
}

const EXAMPLE: [string, [number, number][]][] = [
  ['CD3E', [[92, 2.6], [6, 0.2], [4, 0.1], [21, 0.5]]],
  ['CD8A', [[48, 1.8], [2, 0.1], [3, 0.1], [12, 0.3]]],
  ['MS4A1', [[3, 0.1], [88, 2.9], [5, 0.1], [2, 0.1]]],
  ['CD79A', [[4, 0.1], [94, 3.1], [6, 0.2], [3, 0.1]]],
  ['CD14', [[2, 0.1], [5, 0.1], [86, 2.4], [4, 0.1]]],
  ['LYZ', [[18, 0.4], [26, 0.6], [99, 3.6], [22, 0.5]]],
  ['NKG7', [[35, 0.9], [4, 0.1], [12, 0.3], [97, 3.3]]],
  ['GNLY', [[22, 0.7], [3, 0.1], [8, 0.2], [91, 3.0]]],
]
const EXAMPLE_TYPES = ['T cells', 'B cells', 'Monocytes', 'NK cells']

export function dotPlotStart(): Pick<ChartData, 'groups' | 'rowNames' | 'xTitle' | 'yTitle' | 'legend' | 'dotPlot'> {
  return {
    groups: EXAMPLE_TYPES.flatMap((name, k) => [
      { name, values: EXAMPLE.map(([, cells]) => cells[k]?.[0] ?? null) },
      { name: `${name} (mean)`, values: EXAMPLE.map(([, cells]) => cells[k]?.[1] ?? null) },
    ]),
    rowNames: EXAMPLE.map(([gene]) => gene),
    xTitle: '',
    yTitle: '',
    legend: false,
    dotPlot: { ...DOT_PLOT_DEFAULTS },
  }
}
