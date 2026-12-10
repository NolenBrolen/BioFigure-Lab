import { tFor } from '@biofigure-lab/i18n'
import { sankey, sankeyJustify, sankeyLeft, type SankeyLink, type SankeyNode } from 'd3-sankey'

import { tint } from './chart-distribution'
import { COLOR_BLIND_SAFE, fitText, MIN_TEXT, parseNumber, rowCount, unquote, type ChartData, type ChartDrawing, type ChartGroup, type ChartText, type Measure } from './chart-model'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'
import { orient, type ImportChoice, type Table } from './data-import'

const tc = tFor('canvas')

export type SankeySettings = {
  nodeColors: Record<string, string>
  bandColor: 'source' | 'target' | 'gray'
  bandStrength: number
  nodeWidth: number
  nodeGap: number
  align: 'justify' | 'left'
  showValues: boolean
}

export const SANKEY_DEFAULTS: SankeySettings = {
  nodeColors: {},
  bandColor: 'source',
  bandStrength: 0.45,
  nodeWidth: 10,
  nodeGap: 10,
  align: 'justify',
  showValues: true,
}

export const sankeySettings = (chart: Pick<ChartData, 'sankey'>): SankeySettings => ({ ...SANKEY_DEFAULTS, ...chart.sankey, nodeColors: { ...chart.sankey?.nodeColors } })

const START_FLOWS: [string, string, number][] = [
  ['Stage I', 'Surgery', 60],
  ['Stage I', 'Radiotherapy', 20],
  ['Stage II', 'Surgery', 40],
  ['Stage II', 'Chemotherapy', 30],
  ['Stage III', 'Chemotherapy', 35],
  ['Stage III', 'Radiotherapy', 15],
  ['Surgery', 'Remission', 80],
  ['Surgery', 'Relapse', 20],
  ['Chemotherapy', 'Remission', 40],
  ['Chemotherapy', 'Relapse', 25],
  ['Radiotherapy', 'Remission', 25],
  ['Radiotherapy', 'Relapse', 10],
]

export function sankeyStart(): Pick<ChartData, 'groups' | 'rowNames' | 'toNames' | 'legend' | 'xTitle' | 'yTitle' | 'sankey'> {
  return {
    groups: [{ name: 'Patients', values: START_FLOWS.map(([, , n]) => n) }],
    rowNames: START_FLOWS.map(([from]) => from),
    toNames: START_FLOWS.map(([, to]) => to),
    legend: false,
    xTitle: '',
    yTitle: '',
    sankey: { ...SANKEY_DEFAULTS },
  }
}

export type Flow = { from: string; to: string; amount: number; row: number }

export function sankeyFlows(chart: Pick<ChartData, 'groups' | 'rowNames' | 'toNames'>): Flow[] {
  const amounts = chart.groups[0]?.values ?? []
  const flows: Flow[] = []
  const rows = Math.max(amounts.length, chart.rowNames?.length ?? 0, chart.toNames?.length ?? 0)
  for (let row = 0; row < rows; row++) {
    const from = (chart.rowNames?.[row] ?? '').trim()
    const to = (chart.toNames?.[row] ?? '').trim()
    const amount = amounts[row]
    if (from && to && from !== to && typeof amount === 'number' && Number.isFinite(amount) && amount > 0) flows.push({ from, to, amount, row })
  }
  return flows
}

export function sankeyNodeNames(flows: Flow[]): string[] {
  const names = new Set<string>()
  for (const f of flows) {
    names.add(f.from)
    names.add(f.to)
  }
  return [...names]
}

export function nodeColor(chart: Pick<ChartData, 'sankey' | 'colors'>, names: string[], name: string): string {
  const own = chart.sankey?.nodeColors[name]
  if (own) return own
  const palette = chart.colors.length ? chart.colors : COLOR_BLIND_SAFE
  return palette[Math.max(names.indexOf(name), 0) % palette.length] ?? '#000000'
}

export type LaidNode = { name: string; value: number; x0: number; x1: number; y0: number; y1: number; column: number; columns: number }
export type LaidBand = { from: string; to: string; amount: number; row: number; x0: number; x1: number; y0: number; y1: number; width: number }
export type SankeyLayout = { nodes: LaidNode[]; bands: LaidBand[]; circular: boolean }

export function sankeyLayout(flows: Flow[], box: { x: number; y: number; width: number; height: number }, settings: Pick<SankeySettings, 'nodeWidth' | 'nodeGap' | 'align'>): SankeyLayout {
  if (flows.length === 0) return { nodes: [], bands: [], circular: false }
  const names = sankeyNodeNames(flows)
  type N = { name: string }
  type L = { source: string; target: string; value: number; row: number }
  const nodes: N[] = names.map((name) => ({ name }))
  const links: L[] = flows.map((f) => ({ source: f.from, target: f.to, value: f.amount, row: f.row }))
  const gap = Math.max(0, Math.min(settings.nodeGap, box.height / Math.max(names.length, 1) / 2))
  const layout = sankey<N, L>()
    .nodeId((n) => n.name)
    .nodeAlign(settings.align === 'left' ? sankeyLeft : sankeyJustify)
    .nodeWidth(Math.max(1, Math.min(settings.nodeWidth, box.width / 4)))
    .nodePadding(gap)
    .extent([
      [box.x, box.y],
      [box.x + Math.max(box.width, 2), box.y + Math.max(box.height, 2)],
    ])
    .iterations(32)
  let graph: { nodes: SankeyNode<N, L>[]; links: SankeyLink<N, L>[] }
  try {
    graph = layout({ nodes, links })
  } catch {
    return { nodes: [], bands: [], circular: true }
  }
  const lefts = [...new Set(graph.nodes.map((n) => Math.round((n.x0 ?? 0) * 1000) / 1000))].sort((p, q) => p - q)
  const columnOf = (n: SankeyNode<N, L>) => Math.max(lefts.indexOf(Math.round((n.x0 ?? 0) * 1000) / 1000), 0)
  const columns = Math.max(lefts.length, 1)
  const laidNodes: LaidNode[] = graph.nodes.map((n) => ({ name: n.name, value: n.value ?? 0, x0: n.x0 ?? 0, x1: n.x1 ?? 0, y0: n.y0 ?? 0, y1: n.y1 ?? 0, column: columnOf(n), columns }))
  const laidBands: LaidBand[] = graph.links.map((l) => {
    const source = l.source as SankeyNode<N, L>
    const target = l.target as SankeyNode<N, L>
    return { from: source.name, to: target.name, amount: l.value, row: l.row, x0: source.x1 ?? 0, x1: target.x0 ?? 0, y0: l.y0 ?? 0, y1: l.y1 ?? 0, width: l.width ?? 0 }
  })
  return { nodes: laidNodes, bands: laidBands, circular: false }
}

export function bandOutline(band: Pick<LaidBand, 'x0' | 'x1' | 'y0' | 'y1' | 'width'>, steps = 24): { x: number; y: number }[] {
  const half = band.width / 2
  const mid = (band.x0 + band.x1) / 2
  const edge = (offset: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps
      const u = 1 - t
      const x = u * u * u * band.x0 + 3 * u * u * t * mid + 3 * u * t * t * mid + t * t * t * band.x1
      const y = (u * u * u + 3 * u * u * t) * (band.y0 + offset) + (3 * u * t * t + t * t * t) * (band.y1 + offset)
      return { x, y }
    })
  return [...edge(-half), ...edge(half).reverse()]
}

export function renameTarget(chart: ChartData, r: number, name: string): ChartData {
  const toNames = Array.from({ length: Math.max(rowCount(chart), r + 1, chart.toNames?.length ?? 0) }, (_, i) => chart.toNames?.[i] ?? '')
  toNames[r] = name
  return { ...chart, toNames }
}

export function renameSource(chart: ChartData, r: number, name: string): ChartData {
  const rowNames = Array.from({ length: Math.max(rowCount(chart), r + 1, chart.rowNames?.length ?? 0) }, (_, i) => chart.rowNames?.[i] ?? '')
  rowNames[r] = name
  return { ...chart, rowNames }
}

const isText = (cell: string) => cell.trim() !== '' && parseNumber(cell) === null

export function pasteFlows(chart: ChartData, text: string, at: { group: number; row: number }): ChartData {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((row, i, all) => row.trim() !== '' || i < all.length - 1)
  const cells = lines.map((row) => row.split(row.includes('\t') ? '\t' : row.includes(';') ? ';' : /,(?=\D)|\s{2,}/).map(unquote))
  const first = at.group === -1 ? 0 : at.group === -2 ? 1 : 2 + Math.max(at.group, 0)
  const amountAt = 2 - first
  const header = amountAt >= 0 && (cells[0]?.length ?? 0) > amountAt && isText(cells[0]?.[amountAt] ?? '')
  const body = header ? cells.slice(1) : cells
  if (body.length === 0) return chart
  const start = Math.max(at.row, 0)
  const replace = first === 0 && start === 0
  const height = replace ? body.length : Math.max(rowCount(chart), chart.rowNames?.length ?? 0, chart.toNames?.length ?? 0, start + body.length)
  const fromNames = Array.from({ length: height }, (_, i) => (replace ? '' : (chart.rowNames?.[i] ?? '')))
  const toNames = Array.from({ length: height }, (_, i) => (replace ? '' : (chart.toNames?.[i] ?? '')))
  const groups: ChartGroup[] = chart.groups.length ? chart.groups.map((g) => ({ ...g, values: Array.from({ length: height }, (_, i) => (replace ? null : (g.values[i] ?? null))) })) : [{ name: 'Amount', values: Array.from({ length: height }, () => null) }]
  body.forEach((row, i) => {
    const r = start + i
    row.forEach((cell, j) => {
      const column = first + j
      if (column === 0) fromNames[r] = cell
      else if (column === 1) toNames[r] = cell
      else {
        const group = (groups[column - 2] ??= { name: `Group ${column - 1}`, values: Array.from({ length: height }, () => null) })
        group.values[r] = parseNumber(cell)
      }
    })
  })
  if (header && amountAt >= 0 && groups[0]) groups[0] = { ...groups[0], name: cells[0]?.[amountAt]?.trim() || groups[0].name }
  return { ...chart, groups: groups.map((g) => ({ ...g, values: Array.from({ length: height }, (_, i) => g.values[i] ?? null) })), rowNames: fromNames, toNames }
}

export function importedFlowNames(rows: Table, choice: Pick<ImportChoice, 'header' | 'orientation' | 'leftOut'>): { rowNames: string[]; toNames: string[] } | undefined {
  const lines = orient(rows, choice.orientation)
  const body = choice.header ? lines.slice(1) : lines
  const columns = [...choice.leftOut].sort((a, b) => a - b).filter((c) => body.some((row) => isText(row[c] ?? '')))
  const [from, to] = columns
  if (from === undefined || to === undefined) return undefined
  return { rowNames: body.map((row) => (row[from] ?? '').trim()), toNames: body.map((row) => (row[to] ?? '').trim()) }
}

const LINE = 1.2
const amountText = (value: number) => String(Number(value.toPrecision(6)))
const SIDE_SHARE = 0.3

export function fitOneLine(text: string, room: number, size: number, floor: number, width: (line: string, size: number) => number): { text: string; size: number } {
  const full = width(text, size)
  if (full <= room) return { text, size }
  const shrunk = Math.max((size * room) / full, floor)
  if (width(text, shrunk) <= room) return { text, size: shrunk }
  let lo = 0
  let hi = text.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (width(`${text.slice(0, mid).trimEnd()}…`, shrunk) <= room) lo = mid
    else hi = mid - 1
  }
  return { text: lo > 0 ? `${text.slice(0, lo).trimEnd()}…` : '…', size: shrunk }
}

export function drawSankey(chart: ChartData, measure: Measure): ChartDrawing {
  const s = sankeySettings(chart)
  const flows = sankeyFlows(chart)
  const names = sankeyNodeNames(flows)
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, sz: number) => measure(line, sz, font)
  const d: Omit<ChartDrawing, 'plot' | 'horizontal' | 'crowded' | 'columns'> = { rects: [], lines: [], gridLines: [], polylines: [], polygons: [], dots: [], texts: [] }
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number }) => d.texts.push({ size, color: ink, font, ...t })
  const floor = (sz: number) => Math.min(sz, Math.max(MIN_TEXT, sz * 0.7))

  const head = fitText(chart.title.trim(), chart.width, headSize, floor(headSize), (line, sz) => measure(line, sz, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const top = size * 0.8 + (chart.titlePosition === 'top' ? headBlock : 0)
  const bottom = chart.height - size * 0.6 - (chart.titlePosition === 'bottom' ? headBlock : 0) - captionBlock
  const h = Math.max(bottom - top, 20)

  const label = (n: { name: string; value: number }) => (s.showValues ? `${n.name} ${amountText(n.value)}` : n.name)
  const gapText = size * 0.4
  const rough = sankeyLayout(flows, { x: 0, y: top, width: chart.width, height: h }, s)
  const room = (column: (n: LaidNode) => boolean) => Math.min(chart.width * SIDE_SHARE, Math.max(0, ...rough.nodes.filter(column).map((n) => width(label(n), size) + gapText)))
  const leftRoom = chart.tickLabels ? room((n) => n.column === 0) : 0
  const rightRoom = chart.tickLabels ? room((n) => n.column === n.columns - 1 && n.columns > 1) : 0
  const plotWidth = Math.max(chart.width - leftRoom - rightRoom, 20)
  const laid = sankeyLayout(flows, { x: leftRoom, y: top, width: plotWidth, height: h }, s)
  const colorOf = (name: string) => nodeColor(chart, names, name)

  const strength = Math.min(Math.max(s.bandStrength, 0.15), 1)
  for (const band of laid.bands) {
    const base = s.bandColor === 'gray' ? '#808080' : colorOf(s.bandColor === 'target' ? band.to : band.from)
    const fill = tint(base, 1 - strength)
    d.polygons.push({ points: bandOutline(band), fill, stroke: fill, width: 0.25 })
  }
  for (const node of laid.nodes) d.rects.push({ x: node.x0, y: node.y0, width: Math.max(node.x1 - node.x0, 0.5), height: Math.max(node.y1 - node.y0, 0.5), fill: colorOf(node.name) })

  if (chart.tickLabels) {
    const lefts = [...new Set(laid.nodes.map((n) => n.x0))].sort((p, q) => p - q)
    for (const node of laid.nodes) {
      const tall = node.y1 - node.y0 + Math.min(s.nodeGap, 12)
      const sz = Math.max(MIN_TEXT, Math.min(size, tall * 0.9))
      const first = node.column === 0 && node.columns > 1
      const last = node.column === node.columns - 1
      const anchor = first ? 'end' : 'start'
      const x = first ? node.x0 - gapText : node.x1 + gapText
      const next = lefts[node.column + 1]
      const roomFor = first ? x : last || next === undefined ? chart.width - x : next - gapText - x
      const fitted = fitOneLine(label(node), Math.max(roomFor, 0), sz, node.column === 0 || last ? sz : Math.max(MIN_TEXT, sz * 0.7), width)
      text({ text: fitted.text, x, y: (node.y0 + node.y1) / 2 + fitted.size * 0.35, size: fitted.size, anchor, role: { kind: 'tick' } })
    }
  }

  const note = laid.circular ? tc('graph.sankeyCircular') : flows.length === 0 ? tc('graph.sankeyEmpty') : ''
  if (note) {
    const fit = fitText(note, chart.width * 0.9, size, MIN_TEXT, width)
    fit.lines.forEach((line, i) => text({ text: line, x: chart.width / 2, y: top + h / 2 + (i - (fit.lines.length - 1) / 2) * fit.size * LINE, size: fit.size, anchor: 'middle', role: { kind: 'stats' } }))
  }

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : bottom + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  return { ...d, plot: { left: leftRoom, top, width: plotWidth, height: h, band: 0 }, horizontal: false, crowded: false, columns: [] }
}
