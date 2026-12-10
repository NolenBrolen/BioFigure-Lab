import { axisShare, DASHES, frameLines, gridLines, tickFormatter } from './chart-axis-style'
import { fitText, groupColor, MIN_TEXT, niceTicks, yLabel, type ChartData, type ChartDrawing, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type AreaSettings = {
  percent: boolean
}

export const AREA_DEFAULTS: AreaSettings = { percent: false }

export const areaSettings = (chart: Pick<ChartData, 'area'>): AreaSettings => ({ ...AREA_DEFAULTS, ...chart.area })

export function areaStart(): Pick<ChartData, 'groups' | 'xTitle' | 'yTitle' | 'legend' | 'area'> {
  return {
    groups: [
      { name: 'Day', values: [0, 2, 4, 6, 8, 10, 12] },
      { name: 'Bacteroidaceae', values: [42, 38, 30, 26, 28, 33, 37] },
      { name: 'Lachnospiraceae', values: [25, 24, 22, 20, 23, 25, 26] },
      { name: 'Ruminococcaceae', values: [18, 17, 14, 12, 15, 17, 18] },
      { name: 'Enterobacteriaceae', values: [5, 12, 26, 34, 24, 14, 8] },
    ],
    xTitle: 'Day',
    yTitle: 'Relative abundance',
    legend: true,
    area: { percent: true },
  }
}

export type AreaLayer = { group: number; name: string; color: string }
export type AreaStack = {
  layers: AreaLayer[]
  xs: number[]
  bottoms: number[][]
  tops: number[][]
}

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

export function areaStack(chart: ChartData): AreaStack {
  const percent = areaSettings(chart).percent
  const columns = chart.groups.slice(1)
  const layers = columns.map((g, i) => ({ group: i + 1, name: g.name, color: groupColor(chart, i) }))
  const rows = (chart.groups[0]?.values ?? [])
    .map((x, row) => ({ x, row }))
    .filter((r): r is { x: number; row: number } => finite(r.x))
    .sort((a, b) => a.x - b.x || a.row - b.row)
  const bottoms: number[][] = layers.map(() => [])
  const tops: number[][] = layers.map(() => [])
  for (const { row } of rows) {
    const parts = columns.map((g) => {
      const v = g.values[row]
      return finite(v) && v > 0 ? v : 0
    })
    const total = parts.reduce((a, b) => a + b, 0)
    const scale = percent ? (total > 0 ? 100 / total : 0) : 1
    let height = 0
    parts.forEach((v, k) => {
      bottoms[k]?.push(height)
      height += v * scale
      tops[k]?.push(height)
    })
  }
  return { layers, xs: rows.map((r) => r.x), bottoms, tops }
}

export type AreaAxis = { min: number; max: number; ticks: number[] }

export function areaAxes(chart: ChartData, xCount = 5, yCount = 5): { x: AreaAxis; y: AreaAxis } {
  const stack = areaStack(chart)
  const percent = areaSettings(chart).percent
  const xLo = stack.xs[0] ?? 0
  const xHi = stack.xs.at(-1) ?? 1
  const x = xHi > xLo ? { min: xLo, max: xHi } : { min: xLo, max: xLo + 1 }
  const inRange = (t: number, a: { min: number; max: number }) => t >= a.min - 1e-9 * Math.max(1, Math.abs(a.min)) && t <= a.max + 1e-9 * Math.max(1, Math.abs(a.max))
  const whole = stack.xs.every(Number.isInteger)
  const xTicks = niceTicks(x.min, x.max, xCount).filter((t) => inRange(t, x) && (!whole || Number.isInteger(t)))
  const highest = Math.max(0, ...(stack.tops.at(-1) ?? []), ...(chart.referenceLines ?? []).map((r) => r.value).filter(Number.isFinite))
  const auto = percent ? [0, 100] : niceTicks(0, highest > 0 ? highest : 1, yCount)
  const yMin = chart.yMin ?? auto[0] ?? 0
  const yMax = chart.yMax ?? auto.at(-1) ?? 1
  const y = yMax > yMin ? { min: yMin, max: yMax } : { min: yMin, max: yMin + 1 }
  const yTicks = niceTicks(y.min, y.max, yCount).filter((t) => inRange(t, y))
  return { x: { ...x, ticks: xTicks.length >= 2 ? xTicks : [x.min, x.max] }, y: { ...y, ticks: yTicks } }
}

export const areaYLabel = (chart: ChartData) => (areaSettings(chart).percent && !chart.yUnit.trim() ? `${chart.yTitle} (%)`.trim() : yLabel(chart))

const LINE = 1.2

export const AREA_NEEDS_X = 'Needs at least two rows with an x value'

export function drawArea(chart: ChartData, measure: Measure): ChartDrawing {
  const stack = areaStack(chart)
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
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock
  const tickDepth = chart.tickLabels ? 6 + size * 1.25 : 6
  const yTitle = areaYLabel(chart)

  const plan = (guess: { w: number; h: number }) => {
    let yCount = 5
    while (yCount > 2 && guess.h / yCount < size * 2.2) yCount--
    const xLabelRoom = (count: number) => {
      const axis = areaAxes(chart, count, yCount).x
      const format = tickFormatter(axis.ticks, false)
      return Math.max(size, ...axis.ticks.map((t) => width(format(t), size))) * 1.6
    }
    let xCount = 5
    while (xCount > 2 && guess.w / xCount < xLabelRoom(xCount)) xCount--
    const axes = areaAxes(chart, xCount, yCount)
    const formatX = tickFormatter(axes.x.ticks, false)
    const formatY = tickFormatter(axes.y.ticks, false)
    const yTickWidth = chart.tickLabels ? Math.max(0, ...axes.y.ticks.map((t) => width(formatY(t), size))) : 0
    const xEnds = chart.tickLabels ? axes.x.ticks.map((t) => ({ t, half: width(formatX(t), size) / 2 })) : []
    const yFit = fitText(yTitle, Math.max(guess.h, 20), titleSize, floor(titleSize), width, 2)
    const xFit = fitText(chart.xTitle, Math.max(guess.w, 20), titleSize, floor(titleSize), width, 2)
    const legendSize = chart.legend && stack.layers.length ? Math.max(Math.min(size, guess.h / (stack.layers.length * 1.6)), Math.min(size, MIN_TEXT)) : size
    const legendWidth = chart.legend && stack.layers.length ? Math.max(...stack.layers.map((l) => width(l.name, legendSize))) + legendSize * 1.4 : 0
    const last = xEnds.at(-1)
    const first = xEnds.at(0)
    const lastHalf = last && last.t >= axes.x.max - 1e-9 ? last.half : 0
    const firstHalf = first && first.t <= axes.x.min + 1e-9 ? first.half : 0
    const right = Math.max(legendWidth ? legendWidth + size * 1.2 : size, lastHalf + 2)
    const left = Math.max(titleDepth(yFit) + yTickWidth + 8, firstHalf + 2)
    const w = Math.max(chart.width - left - right, 20)
    const h = Math.max(chart.height - top - tickDepth - titleDepth(xFit) - bottomExtra, 20)
    return { axes, formatX, formatY, yFit, xFit, legendSize, left, w, h }
  }
  let layout = plan({ w: chart.width * 0.7, h: chart.height * 0.6 })
  for (let round = 0; round < 3; round++) {
    const next = plan({ w: layout.w, h: layout.h })
    const settled = Math.abs(next.w - layout.w) < 0.5 && Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { axes, formatX, formatY, yFit, xFit, legendSize, left, w, h } = layout
  const plot = { left, top, w, h }
  const alongX = (v: number) => axisShare(v, axes.x, false) * w
  const alongY = (v: number) => axisShare(Math.min(Math.max(v, axes.y.min), axes.y.max), axes.y, false) * h
  const px = (v: number) => left + alongX(v)
  const py = (v: number) => top + h - alongY(v)

  d.gridLines.push(...gridLines(chart, plot, axes.y.ticks, alongY, false))

  if (stack.xs.length > 1) {
    const edge = (heights: number[] | undefined) => stack.xs.map((x, i) => ({ x: px(x), y: py(heights?.[i] ?? 0) }))
    stack.layers.forEach((layer, k) => {
      d.polygons.push({ points: [...edge(stack.tops[k]), ...edge(stack.bottoms[k]).reverse()], fill: layer.color, stroke: layer.color, width: 0.5 })
    })
    stack.layers.slice(0, -1).forEach((_, k) => {
      const points = edge(stack.tops[k])
      points.slice(1).forEach((p, i) => {
        const q = points[i] ?? p
        d.lines.push({ x1: q.x, y1: q.y, x2: p.x, y2: p.y, color: '#ffffff', width: 0.75 })
      })
    })
  }

  if (stack.xs.length < 2) {
    const note = fitText(AREA_NEEDS_X, w * 0.9, size, floor(size), width, 3)
    note.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h / 2 + (i - (note.lines.length - 1) / 2) * note.size * LINE + note.size * 0.35, size: note.size, anchor: 'middle', role: { kind: 'stats' } }))
  }

  d.lines.push(...frameLines(chart.frame, plot, ink))
  const tick = chart.ticks === 'in' ? -4 : 4
  for (const t of axes.y.ticks) {
    d.lines.push({ x1: left - tick, y1: py(t), x2: left, y2: py(t), color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatY(t), x: left - 6, y: py(t) + size * 0.35, anchor: 'end', role: { kind: 'tick' } })
  }
  for (const t of axes.x.ticks) {
    d.lines.push({ x1: px(t), y1: top + h, x2: px(t), y2: top + h + tick, color: ink, width: 1 })
    if (chart.tickLabels) text({ text: formatX(t), x: px(t), y: top + h + 6 + size, anchor: 'middle', role: { kind: 'tick' } })
  }

  yFit.lines.forEach((line, i) => {
    const along = width(line, yFit.size) / 2
    const ly = chart.yTitleAlign === 'left' ? top + h - along : chart.yTitleAlign === 'right' ? top + along : top + h / 2
    text({ text: line, x: yFit.size * (0.9 + i * LINE), y: ly, size: yFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } })
  })
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: top + h + tickDepth + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  chart.referenceLines.forEach((ref, i) => {
    if (!Number.isFinite(ref.value) || ref.value < axes.y.min || ref.value > axes.y.max) return
    const y = py(ref.value)
    d.lines.push({ x1: left, y1: y, x2: left + w, y2: y, color: ink, width: 1, ...(ref.style === 'dashed' ? { dash: DASHES.dashed } : {}) })
    const name = ref.label.trim()
    if (name) text({ text: name, x: left + w - 2, y: y - 3, size: size - 1, anchor: 'end', role: { kind: 'reference', index: i } })
  })

  if (chart.legend) {
    const lx = left + w + size * 1.2
    ;[...stack.layers].reverse().forEach((layer, i) => {
      const ly = top + legendSize * 0.6 + i * legendSize * 1.6
      d.rects.push({ x: lx, y: ly - legendSize * 0.45, width: legendSize * 0.9, height: legendSize * 0.9, fill: layer.color })
      text({ text: layer.name, x: lx + legendSize * 1.4, y: ly + legendSize * 0.35, size: legendSize, anchor: 'start', role: { kind: 'group', index: layer.group } })
    })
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
