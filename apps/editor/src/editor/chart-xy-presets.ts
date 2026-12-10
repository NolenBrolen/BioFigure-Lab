import { isXyPreset, type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import type { ChartData } from './chart-model'
import { blandAltmanScene, blandAltmanStart } from './chart-bland-altman'
import { dotPlotScene, dotPlotStart } from './chart-dot-plot'
import { ellipsesScene, ellipsesStart } from './chart-group-ellipses'
import { manhattanScene, manhattanStart } from './chart-manhattan'
import { volcanoScene, volcanoStart } from './chart-volcano'
import { xyAxes, xyScene, type XyAxis, type XyScene } from './chart-xy'

const scenes = new WeakMap<ChartData, XyScene>()

export function chartScene(chart: ChartData): XyScene {
  if (!isXyPreset(chart.kind)) return xyScene(chart)
  const kept = scenes.get(chart)
  if (kept) return kept
  const scene = chart.kind === 'volcano' ? volcanoScene(chart) : chart.kind === 'manhattan' ? manhattanScene(chart) : chart.kind === 'dot-plot' ? dotPlotScene(chart) : chart.kind === 'ellipses' ? ellipsesScene(chart) : blandAltmanScene(chart)
  scenes.set(chart, scene)
  return scene
}

export const sceneAxes = (chart: ChartData): { x: XyAxis; y: XyAxis } => xyAxes(chart, 5, 5, chartScene(chart))

export function presetStart(kind: ChartKind): Partial<ChartData> {
  if (kind === 'volcano') return volcanoStart()
  if (kind === 'manhattan') return manhattanStart()
  if (kind === 'dot-plot') return dotPlotStart()
  if (kind === 'ellipses') return ellipsesStart()
  return blandAltmanStart()
}
