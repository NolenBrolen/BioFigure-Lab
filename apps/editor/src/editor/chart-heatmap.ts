import { colorBar, colorScale, formatValue, textColorOn, type ColorScale, type ColorScaleId } from './chart-color-scale'
import { fitGroupLabels, fitText, MIN_TEXT, pasteInto, parseNumber, rowCount, unquote, yLabel, type ChartData, type ChartDrawing, type ChartGroup, type ChartText, type Measure, type TextRole } from './chart-model'
import { cluster, dendrogramShape, zScoreRows, type ClusterDistance, type ClusterLinkage, type ClusterTree } from './chart-cluster'
import { orient, type Table } from './data-import'
import type { ImportChoice } from './data-import'
import { DEFAULT_FONT, fontByName, fontStack } from './fonts'

export type HeatmapValues = 'typed' | 'pearson' | 'spearman'

export type HeatmapSettings = {
  values: HeatmapValues
  scale: ColorScaleId
  min: number | null
  max: number | null
  center: number
  symmetric: boolean
  cellValues: boolean
  decimals: number
  colorBar: boolean
  barTitle: string
  clusterRows: boolean
  clusterColumns: boolean
  distance: ClusterDistance
  linkage: ClusterLinkage
  zScore: boolean
}

export const HEATMAP_DEFAULTS: HeatmapSettings = {
  values: 'typed',
  scale: 'viridis',
  min: null,
  max: null,
  center: 0,
  symmetric: true,
  cellValues: false,
  decimals: 2,
  colorBar: true,
  barTitle: '',
  clusterRows: false,
  clusterColumns: false,
  distance: 'euclidean',
  linkage: 'average',
  zScore: false,
}

export const heatmapSettings = (chart: ChartData): HeatmapSettings => ({ ...HEATMAP_DEFAULTS, ...chart.heatmap })

export function heatmapStart(): Pick<ChartData, 'groups' | 'rowNames' | 'yTitle' | 'heatmap'> {
  return {
    groups: [
      { name: 'Control 1', values: [8.1, 5.2, 3.4, 9.8, 6.1, 2.2] },
      { name: 'Control 2', values: [7.8, 5.6, 3.1, 9.5, 6.4, 2.6] },
      { name: 'Treated 1', values: [4.2, 8.9, 7.7, 9.1, 3.3, 6.8] },
      { name: 'Treated 2', values: [3.9, 9.3, 8.2, 8.8, 2.9, 7.4] },
    ],
    rowNames: ['GAPDH', 'IL6', 'TNF', 'ACTB', 'SOX2', 'CXCL8'],
    yTitle: '',
    heatmap: { ...HEATMAP_DEFAULTS, barTitle: 'log₂ expression' },
  }
}

function pairs(x: readonly (number | null)[], y: readonly (number | null)[]): [number[], number[]] {
  const a: number[] = []
  const b: number[] = []
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const p = x[i]
    const q = y[i]
    if (typeof p === 'number' && Number.isFinite(p) && typeof q === 'number' && Number.isFinite(q)) {
      a.push(p)
      b.push(q)
    }
  }
  return [a, b]
}

function pearsonOf(a: number[], b: number[]): number | null {
  const n = a.length
  if (n < 2) return null
  const ma = a.reduce((s, v) => s + v, 0) / n
  const mb = b.reduce((s, v) => s + v, 0) / n
  let sab = 0
  let saa = 0
  let sbb = 0
  for (let i = 0; i < n; i++) {
    const da = (a[i] ?? 0) - ma
    const db = (b[i] ?? 0) - mb
    sab += da * db
    saa += da * da
    sbb += db * db
  }
  if (saa === 0 || sbb === 0) return null
  return Math.max(-1, Math.min(1, sab / Math.sqrt(saa * sbb)))
}

export function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((p, q) => p.v - q.v)
  const out = Array.from({ length: values.length }, () => 0)
  for (let start = 0; start < order.length; ) {
    let end = start
    while (end + 1 < order.length && order[end + 1]?.v === order[start]?.v) end++
    const rank = (start + end) / 2 + 1
    for (let k = start; k <= end; k++) out[order[k]?.i ?? 0] = rank
    start = end + 1
  }
  return out
}

export const pearson = (x: readonly (number | null)[], y: readonly (number | null)[]) => pearsonOf(...pairs(x, y))

export function spearman(x: readonly (number | null)[], y: readonly (number | null)[]): number | null {
  const [a, b] = pairs(x, y)
  return pearsonOf(ranks(a), ranks(b))
}

export function correlationMatrix(columns: readonly (readonly (number | null)[])[], method: 'pearson' | 'spearman'): (number | null)[][] {
  const correlate = method === 'pearson' ? pearson : spearman
  return columns.map((x, i) => columns.map((y, j) => (j < i ? null : correlate(x, y)))).map((row, i, all) => row.map((value, j) => (j < i ? (all[j]?.[i] ?? null) : value)))
}

export type HeatMatrix = { rows: string[]; columns: string[]; cells: (number | null)[][] }

export const rowName = (chart: ChartData, r: number) => chart.rowNames?.[r]?.trim() || `Row ${r + 1}`

export function heatmapMatrix(chart: ChartData): HeatMatrix {
  const settings = heatmapSettings(chart)
  const columns = chart.groups.map((g, i) => g.name.trim() || `Column ${i + 1}`)
  if (settings.values !== 'typed') return { rows: columns, columns, cells: correlationMatrix(chart.groups.map((g) => g.values), settings.values) }
  const rows = rowCount(chart)
  const cells = Array.from({ length: rows }, (_, r) => chart.groups.map((g) => g.values[r] ?? null))
  return {
    rows: Array.from({ length: rows }, (_, r) => rowName(chart, r)),
    columns,
    cells: settings.zScore ? zScoreRows(cells) : cells,
  }
}

export type HeatmapOrder = { rows: number[]; columns: number[]; rowTree: ClusterTree | null; columnTree: ClusterTree | null }

let lastOrder: { key: string; order: HeatmapOrder } | undefined

export function heatmapOrder(chart: ChartData, matrix = heatmapMatrix(chart)): HeatmapOrder {
  const s = heatmapSettings(chart)
  const identity = (n: number) => Array.from({ length: n }, (_, i) => i)
  const nRows = matrix.cells.length
  const nCols = matrix.columns.length
  const byRows = s.clusterRows && nRows > 1
  const byCols = s.clusterColumns && nCols > 1
  if (!byRows && !byCols) return { rows: identity(nRows), columns: identity(nCols), rowTree: null, columnTree: null }
  const key = JSON.stringify([matrix.cells, byRows, byCols, s.distance, s.linkage])
  if (lastOrder?.key === key) return lastOrder.order
  const rowTree = byRows ? cluster(matrix.cells, s.distance, s.linkage) : null
  const columnTree = byCols ? cluster(matrix.columns.map((_, c) => matrix.cells.map((row) => row[c] ?? null)), s.distance, s.linkage) : null
  const order = { rows: rowTree?.order ?? identity(nRows), columns: columnTree?.order ?? identity(nCols), rowTree, columnTree }
  lastOrder = { key, order }
  return order
}

export function heatmapScale(chart: ChartData, matrix = heatmapMatrix(chart)): ColorScale {
  const s = heatmapSettings(chart)
  return colorScale({ scale: s.scale, min: s.min, max: s.max, center: s.center, symmetric: s.symmetric }, matrix.cells.flat(), s.values === 'typed' ? undefined : { min: -1, max: 1 })
}

export function renameRow(chart: ChartData, r: number, name: string): ChartData {
  const rowNames = Array.from({ length: Math.max(rowCount(chart), r + 1, chart.rowNames?.length ?? 0) }, (_, i) => chart.rowNames?.[i] ?? '')
  rowNames[r] = name
  return { ...chart, rowNames }
}

const isText = (cell: string) => cell.trim() !== '' && parseNumber(cell) === null

export function parseMatrix(text: string, rowNames?: boolean): { groups: ChartGroup[]; rowNames: string[] | undefined; header: boolean } {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .filter((row, i, all) => row.trim() !== '' || i < all.length - 1)
  const cells = lines.map((row) => row.split(row.includes('\t') ? '\t' : /;|,(?=\D)|\s{2,}/))
  const header = cells[0]?.slice(1).some(isText) ?? false
  const body = header ? cells.slice(1) : cells
  const named = rowNames ?? body.some((row) => isText(row[0] ?? ''))
  const first = named ? 1 : 0
  const cols = Math.max(0, ...cells.map((row) => row.length)) - first
  return {
    groups: Array.from({ length: Math.max(cols, 0) }, (_, c) => ({
      name: header ? unquote(cells[0]?.[c + first] ?? '') || `Column ${c + 1}` : `Column ${c + 1}`,
      values: body.map((row) => parseNumber(row[c + first] ?? '')),
    })),
    rowNames: named ? body.map((row) => unquote(row[0] ?? '')) : undefined,
    header,
  }
}

export function pasteHeatmap(chart: ChartData, text: string, at: { r: number; c: number }): ChartData {
  const matrix = parseMatrix(text, at.c < 0 ? true : undefined)
  if (!matrix.rowNames) return matrix.header && at.r === 0 && at.c <= 0 ? { ...pasteInto(chart, text, { r: 0, c: 0 }), rowNames: undefined } : pasteInto(chart, text, at)
  if (matrix.groups.length > 0 && at.r === 0 && at.c <= 0 && (matrix.header || at.c < 0 || chart.groups.length <= matrix.groups.length)) {
    return { ...chart, groups: matrix.groups, rowNames: matrix.rowNames }
  }
  const body = matrix.groups.length ? matrix.groups.map((g) => g.values) : []
  const numbers = matrix.rowNames.map((_, r) => body.map((values) => (values[r] === null || values[r] === undefined ? '' : String(values[r]))).join('\t')).join('\n')
  let next = numbers.trim() ? pasteInto(chart, numbers, { r: at.r, c: Math.max(at.c, 0) }) : chart
  matrix.rowNames.forEach((name, i) => (next = renameRow(next, at.r + i, name)))
  return next
}

export function importedRowNames(rows: Table, choice: Pick<ImportChoice, 'header' | 'orientation' | 'leftOut'>, groups = false): string[] | undefined {
  const lines = orient(rows, choice.orientation)
  const body = choice.header ? lines.slice(1) : lines
  const left = [...choice.leftOut].sort((a, b) => a - b)
  const texts = groups ? left.filter((c) => body.some((row) => isText(row[c] ?? ''))) : []
  const distinct = (c: number) => new Set(body.map((row) => (row[c] ?? '').trim()).filter(Boolean)).size
  const column = groups ? texts.reduce<number | undefined>((best, c) => (best === undefined || distinct(c) < distinct(best) ? c : best), undefined) : left[0]
  if (column === undefined || !body.some((row) => isText(row[column] ?? ''))) return undefined
  return body.map((row) => (row[column] ?? '').trim())
}

const LINE = 1.2

export function drawHeatmap(chart: ChartData, measure: Measure): ChartDrawing {
  const settings = heatmapSettings(chart)
  const data = heatmapMatrix(chart)
  const scale = heatmapScale(chart, data)
  const order = heatmapOrder(chart, data)
  const matrix: HeatMatrix = {
    rows: order.rows.map((r) => data.rows[r] ?? ''),
    columns: order.columns.map((c) => data.columns[c] ?? ''),
    cells: order.rows.map((r) => order.columns.map((c) => data.cells[r]?.[c] ?? null)),
  }
  const rowAt = (r: number) => order.rows[r] ?? r
  const columnAt = (c: number) => order.columns[c] ?? c
  const font = fontStack(fontByName(chart.fontFamily) ?? DEFAULT_FONT)
  const size = chart.fontSize
  const titleSize = size + 1
  const headSize = size + 3
  const ink = chart.axisColor
  const width = (line: string, s: number) => measure(line, s, font)
  const texts: ChartText[] = []
  const rects: ChartDrawing['rects'] = []
  const lines: ChartDrawing['lines'] = []
  const text = (t: Omit<ChartText, 'size' | 'color' | 'font'> & { size?: number; color?: string }) => texts.push({ size, color: ink, font, ...t })
  const nRows = Math.max(matrix.rows.length, 1)
  const nCols = Math.max(matrix.columns.length, 1)
  const rowRole = (r: number): TextRole => (settings.values === 'typed' ? { kind: 'tick' } : { kind: 'group', index: rowAt(r) })

  const head = fitText(chart.title.trim(), chart.width, headSize, Math.max(MIN_TEXT, headSize * 0.7), (line, s) => measure(line, s, font, true))
  const headBlock = head.lines.length ? headSize * 0.4 + head.lines.length * head.size * LINE : 0
  const captionSize = size - 1
  const captionLines = chart.caption.trim() ? fitText(chart.caption.trim(), chart.width, captionSize, captionSize, width).lines : []
  const captionBlock = captionLines.length ? captionLines.length * captionSize * 1.35 + captionSize * 0.4 : 0
  const rowTreeDepth = order.rowTree ? Math.min(Math.max(chart.width * 0.12, 16), 64) : 0
  const columnTreeDepth = order.columnTree ? Math.min(Math.max(chart.height * 0.12, 16), 64) : 0
  const treeGap = 3
  const top = size * 0.6 + (chart.titlePosition === 'top' ? headBlock : 0) + (columnTreeDepth ? columnTreeDepth + treeGap : 0)
  const bottomExtra = (chart.titlePosition === 'bottom' ? headBlock : 0) + captionBlock
  const titleDepth = (fit: { size: number; lines: string[] }) => (fit.lines.length ? fit.size * 0.6 + fit.lines.length * fit.size * LINE : 0)

  const rowRoom = chart.width * 0.33
  const widestRow = Math.max(0, ...matrix.rows.map((name) => width(name, size)))
  const rowSize = chart.tickLabels ? Math.max(Math.min(size, (size * rowRoom) / Math.max(widestRow, 1e-6)), Math.min(size, Math.max(MIN_TEXT, size * 0.7))) : size
  const rowDepth = chart.tickLabels ? Math.max(0, ...matrix.rows.map((name) => width(name, rowSize))) + 6 : 2

  const plan = (gridHeight: number) => {
    const yFit = fitText(yLabel(chart), Math.max(gridHeight, 20), titleSize, Math.max(MIN_TEXT, titleSize * 0.7), width, 2)
    const bar = settings.colorBar ? colorBar(scale, { height: Math.max(gridHeight, 20), size, font, ink, title: settings.barTitle, measure }) : undefined
    const left = titleDepth(yFit) + (rowTreeDepth ? rowTreeDepth + treeGap : rowDepth)
    const right = (rowTreeDepth ? rowDepth : 0) + (bar ? bar.width + size * 1.2 : size * 0.3)
    const w = Math.max(chart.width - left - right, 20)
    const band = w / nCols
    const names = chart.tickLabels ? fitGroupLabels(matrix.columns, band, size, width, chart.height * 0.35) : { size, lines: [] as string[][], angle: 0 as const, depth: 4, reach: 0 }
    const xFit = fitText(chart.xTitle, w, titleSize, Math.max(MIN_TEXT, titleSize * 0.7), width, 2)
    const h = Math.max(chart.height - top - names.depth - titleDepth(xFit) - bottomExtra, 20)
    return { yFit, xFit, bar, left, w, band, names, h }
  }
  let layout = plan(chart.height * 0.6)
  for (let round = 0; round < 3; round++) {
    const next = plan(layout.h)
    const settled = Math.abs(next.h - layout.h) < 0.5
    layout = next
    if (settled) break
  }
  const { yFit, xFit, bar, left, w, band, names, h } = layout
  const cellW = w / nCols
  const cellH = h / nRows
  const gap = Math.min(1, cellW * 0.06, cellH * 0.06)

  const shown = settings.cellValues ? matrix.cells.flat().filter((v): v is number => v !== null).map((v) => formatValue(v, settings.decimals)) : []
  const widestValue = Math.max(0, ...shown.map((t) => width(t, size)))
  const valueSize = Math.min(size, ((cellW - gap) * 0.86 * size) / Math.max(widestValue, 1e-6), (cellH - gap) * 0.7)
  const printValues = shown.length > 0 && valueSize >= MIN_TEXT - 1e-9

  matrix.cells.forEach((row, r) =>
    matrix.columns.forEach((_, c) => {
      const value = row[c] ?? null
      const fill = scale.color(value)
      const x = left + c * cellW
      const y = top + r * cellH
      rects.push({ x: x + gap / 2, y: y + gap / 2, width: Math.max(cellW - gap, 0.1), height: Math.max(cellH - gap, 0.1), fill })
      if (printValues && value !== null) text({ text: formatValue(value, settings.decimals), x: x + cellW / 2, y: y + cellH / 2 + valueSize * 0.35, size: valueSize, color: textColorOn(fill), anchor: 'middle', role: { kind: 'tick' } })
    }),
  )

  if (chart.tickLabels) {
    matrix.rows.forEach((name, r) => {
      const y = top + (r + 0.5) * cellH + rowSize * 0.35
      if (rowTreeDepth) text({ text: name, x: left + w + 6, y, size: rowSize, anchor: 'start', role: rowRole(r) })
      else text({ text: name, x: left - 6, y, size: rowSize, anchor: 'end', role: rowRole(r) })
    })
    matrix.columns.forEach((name, c) => {
      const s = names.size
      const mid = left + (c + 0.5) * band
      const role = { kind: 'group', index: columnAt(c) } as const
      if (names.angle === -45) text({ text: name, x: mid + s * 0.3, y: top + h + 6 + s * 0.8, size: s, anchor: 'end', angle: -45, role })
      else if (names.angle === -90) text({ text: name, x: mid + s * 0.35, y: top + h + 6, size: s, anchor: 'end', angle: -90, role })
      else (names.lines[c] ?? [name]).forEach((line, j) => text({ text: line, x: mid, y: top + h + 6 + s * (1 + j * LINE), size: s, anchor: 'middle', role }))
    })
  }
  yFit.lines.forEach((line, i) => text({ text: line, x: yFit.size * (0.9 + i * LINE), y: top + h / 2, size: yFit.size, anchor: 'middle', rotate: true, role: { kind: 'yTitle' } }))
  const xTop = top + h + names.depth
  xFit.lines.forEach((line, i) => text({ text: line, x: left + w / 2, y: xTop + xFit.size * (0.35 + (i + 1) * LINE), size: xFit.size, anchor: 'middle', role: { kind: 'xTitle' } }))

  const polylines: ChartDrawing['polylines'] = []
  const treeLine = { color: ink, width: 0.75 }
  if (order.rowTree) {
    const x = (depth: number) => left - treeGap - depth * rowTreeDepth
    const y = (along: number) => top + along * cellH
    for (const m of dendrogramShape(order.rowTree)) {
      const [a, b] = m.parts
      polylines.push({ ...treeLine, points: [{ x: x(a.depth), y: y(a.along) }, { x: x(m.depth), y: y(a.along) }, { x: x(m.depth), y: y(b.along) }, { x: x(b.depth), y: y(b.along) }] })
    }
  }
  if (order.columnTree) {
    const x = (along: number) => left + along * cellW
    const y = (depth: number) => top - treeGap - depth * columnTreeDepth
    for (const m of dendrogramShape(order.columnTree)) {
      const [a, b] = m.parts
      polylines.push({ ...treeLine, points: [{ x: x(a.along), y: y(a.depth) }, { x: x(a.along), y: y(m.depth) }, { x: x(b.along), y: y(m.depth) }, { x: x(b.along), y: y(b.depth) }] })
    }
  }

  if (bar) {
    const drawn = bar.draw({ x: left + w + (rowTreeDepth ? rowDepth : 0) + size * 1.2, y: top })
    rects.push(...drawn.rects)
    lines.push(...drawn.lines)
    texts.push(...drawn.texts)
  }

  if (head.lines.length) {
    const tx = chart.titleAlign === 'left' ? 0 : chart.titleAlign === 'right' ? chart.width : chart.width / 2
    const ty = chart.titlePosition === 'top' ? head.size : top + h + names.depth + titleDepth(xFit) + head.size * 1.3
    const anchor = chart.titleAlign === 'left' ? 'start' : chart.titleAlign === 'right' ? 'end' : 'middle'
    head.lines.forEach((line, i) => text({ text: line, x: tx, y: ty + i * head.size * LINE, size: head.size, bold: true, anchor, role: { kind: 'title' } }))
  }
  const captionTop = chart.height - captionLines.length * captionSize * 1.35
  const captionX = chart.captionAlign === 'left' ? 0 : chart.captionAlign === 'right' ? chart.width : chart.width / 2
  const captionAnchor = chart.captionAlign === 'left' ? 'start' : chart.captionAlign === 'right' ? 'end' : 'middle'
  captionLines.forEach((line, i) => text({ text: line, x: captionX, y: captionTop + captionSize * (1 + i * 1.35), size: captionSize, anchor: captionAnchor, role: { kind: 'caption' } }))

  return { rects, lines, gridLines: [], polylines, polygons: [], dots: [], texts, plot: { left, top, width: w, height: h, band }, horizontal: false, crowded: false, columns: [] }
}
