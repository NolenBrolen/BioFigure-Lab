import { ARROW_PRESETS, SHAPES, type EndKind, type LineStyle, type MidMark, type Route, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'
import { type ChartKind } from '@biofigure-lab/ui/lib/graph-kinds'

import type { ErrorBars } from '../editor/chart-model'
import type { StatTest } from '../editor/chart-stats'
import { PX_PER_MM } from '../editor/units'

export class SpecError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SpecError'
  }
}

export const PAGE_SIZES: Record<string, { width: number; height: number }> = {
  single: { width: 85, height: 60 },
  'one-and-half': { width: 114, height: 80 },
  double: { width: 174, height: 120 },
  a4: { width: 297, height: 210 },
  'a4-portrait': { width: 210, height: 297 },
  slide: { width: 338.667, height: 190.5 },
}

export type PageSpec = string | { preset?: string; width?: number; height?: number } | { px: [number, number] }

export function pageMm(page: PageSpec | undefined): { width: number; height: number } {
  const size = (name: string) => {
    const found = PAGE_SIZES[name]
    if (!found) throw new SpecError(`page: unknown preset "${name}". Use one of: ${Object.keys(PAGE_SIZES).join(', ')}`)
    return found
  }
  if (page === undefined) return size('double')
  if (typeof page === 'string') return size(page)
  if ('px' in page) return { width: page.px[0] / PX_PER_MM, height: page.px[1] / PX_PER_MM }
  const base = size(page.preset ?? 'double')
  return { width: page.width ?? base.width, height: page.height ?? base.height }
}

type Common = { id?: string; name?: string; rotation?: number; opacity?: number }
type Place = { x?: number; y?: number; cx?: number; cy?: number }

type Held = { in?: string }

export type IconSpec = Common & Place & Held & { type: 'icon'; icon: string; width: number; flip?: 'x' | 'y' | 'xy'; color?: string }
export type ShapeSpec = Common &
  Place &
  Held & {
    type: 'shape'
    kind: ShapeKind
    width: number
    height: number
    fill?: string
    stroke?: string
    strokeWidth?: number
    cornerRadius?: number
    text?: string
    fontSize?: number
    font?: string
    weight?: number
    bold?: boolean
    italic?: boolean
    textColor?: string
    align?: 'left' | 'center' | 'right'
    lineSpacing?: number
    fit?: 'grow' | 'wrap' | 'shrink'
  }
export type TextSpec = Common &
  Place &
  Held & {
    type: 'text'
    text: string
    fontSize?: number
    font?: string
    weight?: number
    bold?: boolean
    italic?: boolean
    color?: string
    align?: 'left' | 'center' | 'right'
    lineSpacing?: number
    width?: number
  }
export type PointSpec = { x: number; y: number }
export type ArrowSpec = Common & {
  type: 'arrow'
  from: string | PointSpec
  to: string | PointSpec
  preset?: string
  route?: Route
  line?: LineStyle
  dashed?: boolean
  start?: EndKind
  end?: EndKind
  mid?: MidMark
  bend?: number | 'auto'
  color?: string
  width?: number
}
export type ChartSpec = Common &
  Place &
  Held & {
    type: 'chart'
    kind: ChartKind
    width: number
    height: number
    errorBars?: ErrorBars
    groups?: { name: string; values: (number | null)[] }[]
    table?: (string | number | null)[][]
    colors?: string[]
    title?: string
    xTitle?: string
    yTitle?: string
    yUnit?: string
    yMin?: number | null
    yMax?: number | null
    tickLabels?: boolean
    legend?: boolean
    fontFamily?: string
    fontSize?: number
    axisColor?: string
    titlePosition?: 'top' | 'bottom'
    titleAlign?: 'left' | 'center' | 'right'
    caption?: string
    barWidth?: number
    test?: StatTest
    showNs?: boolean
    coloredBrackets?: boolean
    testNote?: boolean
  }

export type BlockKind = 'panel' | 'sequence' | 'cycle' | 'branching' | 'comparison' | 'grid' | 'timeline' | 'plate' | 'legend' | 'inset' | 'labeled-icon' | 'abstract' | 'pathway' | 'scale-bar'

export type ChartContent = Omit<ChartSpec, 'type' | 'id' | 'name' | 'rotation' | 'opacity' | 'x' | 'y' | 'cx' | 'cy' | 'width' | 'height' | 'in'>
export type ContentSpec = string | null | { icon: string; color?: string; id?: string; name?: string } | { chart: ChartContent; id?: string; name?: string }

export type TimelineKindSpec = { name: string; marker?: 'triangle' | 'dot' | 'flag' | 'diamond' | 'star' | 'square' }
export type TimelineEventSpec = { kind: number | string; day: number }
export type PlateConditionSpec = { id?: string; name: string; color?: string; short?: string }
export type LegendRowSpec = { label: string; icon?: string; color?: string }

export type BlockSpec = Place & {
  type: 'block'
  kind: BlockKind
  id?: string
  name?: string
  style?: string
  color?: string
  width?: number
  height?: number
  title?: string
  contents?: ContentSpec[]
  steps?: number
  spaceSize?: number
  gap?: number
  direction?: 'across' | 'down'
  labels?: string[] | boolean
  labelsShown?: boolean
  labelPoints?: PointSpec[]
  letter?: boolean
  padding?: number
  strong?: boolean
  variant?: 'versus' | 'change'
  titles?: [string, string]
  between?: 'none' | 'line' | 'vs'
  arrowLabel?: string
  layout?: string
  letters?: boolean
  legend?: boolean
  length?: number
  unit?: string
  kinds?: TimelineKindSpec[]
  events?: TimelineEventSpec[]
  phases?: { name: string; end: number }[]
  wells?: 6 | 12 | 24 | 48 | 96 | 384
  conditions?: PlateConditionSpec[]
  paint?: { condition: string; wells: string[] }[]
  pitch?: number
  rows?: LegendRowSpec[]
  size?: number
  shows?: 'icon' | 'copy'
  tag?: boolean
  caption?: string
  insetSize?: number
  markerSize?: number
  insetAt?: PointSpec
  markerAt?: PointSpec
  headings?: string[]
  captions?: string[]
  captionsShown?: boolean
  ligand?: boolean
  nuclear?: number
  roles?: string[]
  verbs?: string[]
  spread?: number
  scale?: number
  label?: 'above' | 'below' | 'off'
  thick?: number
  midTick?: boolean
}

export type ObjectSpec = IconSpec | ShapeSpec | TextSpec | ArrowSpec | ChartSpec | BlockSpec

export type FigureSpec = { name: string; page?: PageSpec; objects: ObjectSpec[] }

const COMMON = ['type', 'id', 'name', 'rotation', 'opacity']
const PLACE = ['x', 'y', 'cx', 'cy']

export const BLOCK_STYLES: Record<BlockKind, readonly string[]> = {
  panel: ['bar', 'tab', 'soft', 'stripe', 'dashed'],
  sequence: ['arrows', 'timeline', 'cards', 'ribbon'],
  cycle: ['ring', 'segments', 'loop'],
  branching: ['tree', 'fan', 'rows'],
  comparison: ['twin', 'paired', 'split'],
  grid: [],
  timeline: ['lanes', 'ruler', 'pins'],
  plate: ['plate', 'grid', 'labeled'],
  legend: ['plain', 'boxed', 'chips'],
  inset: ['lens', 'frame', 'pin'],
  'labeled-icon': ['plain', 'chips', 'numbers'],
  abstract: ['cards', 'chevrons', 'spotlight'],
  pathway: ['cutout', 'cards', 'bands'],
  'scale-bar': ['plain', 'plate', 'ruler'],
}

const BLOCK_COMMON = ['type', 'id', 'name', 'comment', 'kind', 'style', 'color', ...PLACE]
export const BLOCK_KEYS: Record<BlockKind, string[]> = {
  panel: ['width', 'height', 'title', 'letter', 'padding', 'strong', 'contents'],
  sequence: ['steps', 'contents', 'labels', 'labelsShown', 'gap', 'direction', 'spaceSize'],
  cycle: ['steps', 'contents', 'labels', 'labelsShown', 'gap', 'title', 'spaceSize'],
  branching: ['steps', 'contents', 'labels', 'labelsShown', 'gap', 'spaceSize'],
  comparison: ['variant', 'titles', 'between', 'arrowLabel', 'width', 'height', 'contents', 'spaceSize'],
  grid: ['layout', 'gap', 'letters', 'legend', 'width', 'height', 'contents'],
  timeline: ['length', 'unit', 'width', 'kinds', 'events', 'phases'],
  plate: ['wells', 'conditions', 'paint', 'labels', 'legend', 'pitch'],
  legend: ['layout', 'title', 'size', 'rows'],
  inset: ['shows', 'tag', 'caption', 'insetSize', 'markerSize', 'insetAt', 'markerAt', 'contents'],
  'labeled-icon': ['labels', 'labelPoints', 'spaceSize', 'contents'],
  abstract: ['title', 'headings', 'captions', 'captionsShown', 'width', 'contents'],
  pathway: ['width', 'ligand', 'nuclear', 'steps', 'labels', 'roles', 'verbs', 'contents', 'spaceSize', 'spread'],
  'scale-bar': ['length', 'unit', 'scale', 'label', 'thick', 'size', 'midTick'],
}
export const BLOCK_KINDS = Object.keys(BLOCK_KEYS) as BlockKind[]
const ALL_BLOCK_KEYS = [...new Set([...BLOCK_COMMON, ...Object.values(BLOCK_KEYS).flat()])]
const MARKERS = ['triangle', 'dot', 'flag', 'diamond', 'star', 'square']
const PLATE_SIZES = [6, 12, 24, 48, 96, 384]
const GRID_LAYOUTS = ['two', 'grid', 'big', 'three', 'six']
const SCALE_UNITS = ['nm', 'µm', 'mm']

const KEYS: Record<ObjectSpec['type'], string[]> = {
  icon: [...COMMON, ...PLACE, 'in', 'icon', 'width', 'flip', 'color'],
  shape: [...COMMON, ...PLACE, 'in', 'kind', 'width', 'height', 'fill', 'stroke', 'strokeWidth', 'cornerRadius', 'text', 'fontSize', 'font', 'weight', 'bold', 'italic', 'textColor', 'align', 'lineSpacing', 'fit'],
  text: [...COMMON, ...PLACE, 'in', 'text', 'fontSize', 'font', 'weight', 'bold', 'italic', 'color', 'align', 'lineSpacing', 'width'],
  arrow: [...COMMON, 'from', 'to', 'preset', 'route', 'line', 'dashed', 'start', 'end', 'mid', 'bend', 'color', 'width'],
  block: ALL_BLOCK_KEYS,
  chart: [
    ...COMMON, ...PLACE, 'in', 'kind', 'width', 'height', 'errorBars', 'groups', 'table', 'colors', 'title', 'xTitle', 'yTitle', 'yUnit', 'yMin', 'yMax', 'tickLabels', 'legend', 'fontFamily', 'fontSize',
    'axisColor', 'titlePosition', 'titleAlign', 'caption', 'barWidth', 'test', 'showNs', 'coloredBrackets', 'testNote',
  ],
}

const ARROW_ENDS: EndKind[] = ['none', 'open', 'filled', 'activation', 'inhibition', 'catalysis', 'binding', 'half', 'synapse', 'axon']
export const CHART_KINDS: ChartKind[] = [
  'bar', 'line', 'scatter', 'point', 'slope', 'dots-bars', 'before-after', 'dots-spread', 'dots-box', 'dots-violin', 'floating', 'box', 'violin',
  'bar-h', 'point-h', 'floating-h', 'box-h', 'violin-h', 'raincloud', 'raincloud-h', 'estimation',
]
export const ERROR_BARS: ErrorBars[] = ['sd', 'sem', 'ci95', 'ci90', 'ci99', 'sd2', 'sem2', 'range', 'iqr', 'mad', 'none']

export const shapeKinds = (): string[] => SHAPES.map((shape) => shape.id)

const levenshtein = (a: string, b: string): number => {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0] ?? 0
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j] ?? 0
      row[j] = Math.min(above + 1, (row[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return row[b.length] ?? 0
}

const closest = (word: string, choices: readonly string[]): string | undefined => {
  const best = choices.map((choice) => [choice, levenshtein(word.toLowerCase(), choice.toLowerCase())] as const).sort((a, b) => a[1] - b[1])[0]
  return best && best[1] <= Math.max(2, Math.floor(word.length / 3)) ? best[0] : undefined
}

const oneOf = (where: string, key: string, value: unknown, choices: readonly string[]) => {
  if (typeof value === 'string' && choices.includes(value)) return
  const guess = typeof value === 'string' ? closest(value, choices) : undefined
  throw new SpecError(`${where}: "${key}" is ${JSON.stringify(value)}; use one of: ${choices.join(', ')}${guess ? ` (did you mean "${guess}"?)` : ''}`)
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

function needNumber(where: string, key: string, value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new SpecError(`${where}: "${key}" must be a number, not ${JSON.stringify(value)}`)
}

export function parseSpec(raw: unknown): FigureSpec {
  if (!isRecord(raw)) throw new SpecError('The spec must be a JSON object with "name" and "objects"')
  if (typeof raw.name !== 'string' || raw.name.trim() === '') throw new SpecError('The spec needs a "name" (it names the figure and its files)')
  if (!Array.isArray(raw.objects)) throw new SpecError('The spec needs an "objects" list')
  for (const key of Object.keys(raw)) if (!['name', 'page', 'objects', 'comment'].includes(key)) throw new SpecError(`Unknown top-level key "${key}"`)
  pageMm(raw.page as PageSpec | undefined)
  const ids = new Set<string>()
  const holders = new Set<string>()
  const objects = raw.objects.map((item: unknown, index): ObjectSpec => {
    if (!isRecord(item)) throw new SpecError(`objects[${index}] must be an object`)
    const label = `objects[${index}]${typeof item.id === 'string' ? ` "${item.id}"` : ''}`
    const type = item.type
    if (typeof type !== 'string' || !(type in KEYS)) throw new SpecError(`${label}: "type" must be one of: ${Object.keys(KEYS).join(', ')}`)
    const allowed = KEYS[type as ObjectSpec['type']]
    const object: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(item)) {
      const name = key
      if (key === 'comment') continue
      if (type !== 'block' && !allowed.includes(name)) {
        const guess = closest(key, allowed)
        throw new SpecError(`${label} (${type}): unknown key "${key}"${guess ? `; did you mean "${guess}"?` : `; allowed: ${allowed.join(', ')}`}`)
      }
      object[name] = value
    }
    const claim = (id: unknown) => {
      if (typeof id !== 'string') return
      if (ids.has(id)) throw new SpecError(`${label}: the id "${id}" is used twice`)
      ids.add(id)
    }
    claim(object.id)
    checkObject(label, object as ObjectSpec)
    if (object.type === 'block' && Array.isArray(object.contents)) for (const content of object.contents as ContentSpec[]) if (isRecord(content)) claim(content.id)
    if (typeof object.in === 'string' && !holders.has(object.in)) throw new SpecError(`${label}: "in" is "${object.in}", but no panel block with that id comes before it in the list`)
    if (object.type === 'block' && object.kind === 'panel' && typeof object.id === 'string') holders.add(object.id)
    return object as ObjectSpec
  })
  for (const [index, object] of objects.entries()) {
    if (object.type !== 'arrow') continue
    for (const end of ['from', 'to'] as const) {
      const value = object[end]
      if (typeof value === 'string' && !ids.has(value)) {
        const guess = closest(value, [...ids])
        throw new SpecError(`objects[${index}] (arrow): "${end}" is "${value}", but no object has that id${guess ? `; did you mean "${guess}"?` : ''}`)
      }
    }
  }
  return { name: raw.name, page: raw.page as PageSpec | undefined, objects }
}

function checkPlace(label: string, o: Place, centerOnly = false) {
  const hasTopLeft = o.x !== undefined || o.y !== undefined
  const hasCenter = o.cx !== undefined || o.cy !== undefined
  if (hasTopLeft && hasCenter) throw new SpecError(`${label}: use either x/y (top-left) or cx/cy (center), not both`)
  for (const key of ['x', 'y', 'cx', 'cy'] as const) if (o[key] !== undefined) needNumber(label, key, o[key])
  const ok = hasCenter ? o.cx !== undefined && o.cy !== undefined : o.x !== undefined && o.y !== undefined
  if (!ok) throw new SpecError(`${label}: give both x and y (top-left)${centerOnly ? '' : ', or both cx and cy (center)'}`)
}

function checkObject(label: string, o: ObjectSpec) {
  if (o.type !== 'block' && o.rotation !== undefined) needNumber(label, 'rotation', o.rotation)
  if (o.type !== 'block' && o.opacity !== undefined) needNumber(label, 'opacity', o.opacity)
  switch (o.type) {
    case 'icon':
      if (typeof o.icon !== 'string') throw new SpecError(`${label}: "icon" must be a library id such as "cells/t-cell-simple-flat"`)
      checkPlace(label, o)
      needNumber(label, 'width', o.width)
      if (o.flip !== undefined) oneOf(label, 'flip', o.flip, ['x', 'y', 'xy'])
      return
    case 'shape':
      oneOf(label, 'kind', o.kind, shapeKinds())
      checkPlace(label, o)
      needNumber(label, 'width', o.width)
      needNumber(label, 'height', o.height)
      if (o.align !== undefined) oneOf(label, 'align', o.align, ['left', 'center', 'right'])
      if (o.fit !== undefined) oneOf(label, 'fit', o.fit, ['grow', 'wrap', 'shrink'])
      if (o.text !== undefined) parseMarkup(o.text, label)
      if (o.text !== undefined && (o.kind === 'membrane')) throw new SpecError(`${label}: a membrane takes no text`)
      return
    case 'text':
      if (typeof o.text !== 'string') throw new SpecError(`${label}: "text" must be a string`)
      parseMarkup(o.text, label)
      checkPlace(label, o)
      if (o.align !== undefined) oneOf(label, 'align', o.align, ['left', 'center', 'right'])
      return
    case 'arrow': {
      for (const end of ['from', 'to'] as const) {
        const value = o[end]
        const point = isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number'
        if (typeof value !== 'string' && !point) throw new SpecError(`${label}: "${end}" must be an object id or a point like {"x": 10, "y": 20}`)
      }
      if (o.preset !== undefined) oneOf(label, 'preset', o.preset, ARROW_PRESETS.map((preset) => preset.id))
      if (o.route !== undefined) oneOf(label, 'route', o.route, ['straight', 'curved', 'elbow'])
      if (o.line !== undefined) oneOf(label, 'line', o.line, ['solid', 'dashed', 'dotted'])
      if (o.start !== undefined) oneOf(label, 'start', o.start, ARROW_ENDS)
      if (o.end !== undefined) oneOf(label, 'end', o.end, ARROW_ENDS)
      if (o.mid !== undefined) oneOf(label, 'mid', o.mid, ['none', 'tick'])
      if (o.bend !== undefined && o.bend !== 'auto' && !(typeof o.bend === 'number' && o.bend >= -0.5 && o.bend <= 0.5)) throw new SpecError(`${label}: "bend" must be "auto" or a number from -0.5 to 0.5`)
      return
    }
    case 'chart':
      oneOf(label, 'kind', o.kind, CHART_KINDS)
      checkPlace(label, o)
      needNumber(label, 'width', o.width)
      needNumber(label, 'height', o.height)
      checkChartData(label, o)
      return
    case 'block':
      checkBlock(label, o)
      return
  }
}

function checkChartData(label: string, o: Pick<ChartSpec, 'errorBars' | 'groups' | 'table'>) {
  if (o.errorBars !== undefined) oneOf(label, 'errorBars', o.errorBars, ERROR_BARS)
  if (!o.groups && !o.table) throw new SpecError(`${label}: give the data as "groups" or "table"`)
  if (o.groups && o.table) throw new SpecError(`${label}: give the data as "groups" or "table", not both`)
}

const needStrings = (label: string, key: string, value: unknown) => {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new SpecError(`${label}: "${key}" must be a list of texts`)
}
const needBoolean = (label: string, key: string, value: unknown) => {
  if (typeof value !== 'boolean') throw new SpecError(`${label}: "${key}" must be true or false, not ${JSON.stringify(value)}`)
}
const needText = (label: string, key: string, value: unknown) => {
  if (typeof value !== 'string') throw new SpecError(`${label}: "${key}" must be a text, not ${JSON.stringify(value)}`)
}
const needColor = (label: string, key: string, value: unknown) => {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new SpecError(`${label}: "${key}" must be a hex color like "#0072b2", not ${JSON.stringify(value)}`)
}

function checkContents(label: string, contents: unknown) {
  if (!Array.isArray(contents)) throw new SpecError(`${label}: "contents" must be a list (use null to leave a space empty)`)
  contents.forEach((content: unknown, index) => {
    const where = `${label}: contents[${index}]`
    if (content === null || typeof content === 'string') return
    if (!isRecord(content)) throw new SpecError(`${where} must be an icon id, null, {"icon": ...} or {"chart": ...}`)
    const keys = 'chart' in content ? ['chart', 'id', 'name', 'comment'] : ['icon', 'color', 'id', 'name', 'comment']
    for (const key of Object.keys(content)) {
      if (!keys.includes(key)) {
        const guess = closest(key, keys)
        throw new SpecError(`${where}: unknown key "${key}"${guess ? `; did you mean "${guess}"?` : `; allowed: ${keys.join(', ')}`}`)
      }
    }
    if ('chart' in content) {
      if (!isRecord(content.chart)) throw new SpecError(`${where}: "chart" must be an object like {"kind": "bar", "groups": [...]}`)
      const chart = content.chart
      const allowed = KEYS.chart.filter((key) => !['type', 'id', 'name', 'rotation', 'opacity', 'x', 'y', 'cx', 'cy', 'width', 'height', 'in'].includes(key))
      for (const key of Object.keys(chart)) {
        if (!allowed.includes(key) && key !== 'comment') {
          const guess = closest(key, allowed)
          throw new SpecError(`${where}.chart: unknown key "${key}"${guess ? `; did you mean "${guess}"?` : `; allowed: ${allowed.join(', ')}`}`)
        }
      }
      oneOf(`${where}.chart`, 'kind', chart.kind, CHART_KINDS)
      checkChartData(`${where}.chart`, chart)
    } else {
      if (typeof content.icon !== 'string') throw new SpecError(`${where}: "icon" must be a library id such as "cells/t-cell-simple-flat"`)
      if (content.color !== undefined) needColor(where, 'color', content.color)
    }
  })
}

function checkBlock(label: string, o: BlockSpec) {
  oneOf(label, 'kind', o.kind, BLOCK_KINDS)
  const kind = o.kind
  const allowed = [...BLOCK_COMMON, ...BLOCK_KEYS[kind]]
  for (const key of Object.keys(o)) {
    if (allowed.includes(key)) continue
    const guess = closest(key, allowed)
    const elsewhere = BLOCK_KINDS.filter((other) => BLOCK_KEYS[other].includes(key))
    throw new SpecError(
      `${label} (block ${kind}): "${key}" does not apply to a ${kind} block${guess ? `; did you mean "${guess}"?` : elsewhere.length > 0 ? `; it is for: ${elsewhere.join(', ')}` : `; allowed: ${allowed.join(', ')}`}`,
    )
  }
  const placedByParts = kind === 'inset' && (o.insetAt !== undefined || o.markerAt !== undefined) && [o.x, o.y, o.cx, o.cy].every((value) => value === undefined)
  if (!placedByParts) checkPlace(label, o)
  if (o.style !== undefined) {
    if (BLOCK_STYLES[kind].length === 0) throw new SpecError(`${label}: a ${kind} block has no "style"`)
    oneOf(label, 'style', o.style, BLOCK_STYLES[kind])
  }
  if (o.color !== undefined) needColor(label, 'color', o.color)
  for (const key of ['width', 'height', 'steps', 'spaceSize', 'gap', 'padding', 'length', 'pitch', 'size', 'insetSize', 'markerSize', 'nuclear', 'scale', 'thick', 'spread'] as const) {
    if (o[key] !== undefined) needNumber(label, key, o[key])
  }
  for (const key of ['title', 'unit', 'arrowLabel', 'caption'] as const) if (o[key] !== undefined) needText(label, key, o[key])
  for (const key of ['labelsShown', 'letter', 'strong', 'letters', 'legend', 'tag', 'captionsShown', 'ligand', 'midTick'] as const) if (o[key] !== undefined) needBoolean(label, key, o[key])
  if (o.contents !== undefined) checkContents(label, o.contents)
  if (o.labels !== undefined) {
    if (kind === 'plate') needBoolean(label, 'labels', o.labels)
    else needStrings(label, 'labels', o.labels)
  }
  for (const key of ['headings', 'captions', 'roles', 'verbs'] as const) if (o[key] !== undefined) needStrings(label, key, o[key])
  if (o.direction !== undefined) oneOf(label, 'direction', o.direction, ['across', 'down'])
  if (o.variant !== undefined) oneOf(label, 'variant', o.variant, ['versus', 'change'])
  if (o.between !== undefined) oneOf(label, 'between', o.between, ['none', 'line', 'vs'])
  if (o.titles !== undefined && !(Array.isArray(o.titles) && o.titles.length === 2 && o.titles.every((title) => typeof title === 'string'))) throw new SpecError(`${label}: "titles" must be two texts, like ["Control", "Treatment"]`)
  if (o.layout !== undefined) oneOf(label, 'layout', o.layout, kind === 'legend' ? ['down', 'across'] : GRID_LAYOUTS)
  if (o.shows !== undefined) oneOf(label, 'shows', o.shows, ['icon', 'copy'])
  if (o.label !== undefined) oneOf(label, 'label', o.label, ['above', 'below', 'off'])
  if (o.unit !== undefined && kind === 'scale-bar') oneOf(label, 'unit', o.unit, SCALE_UNITS)
  if (o.wells !== undefined && !PLATE_SIZES.includes(o.wells)) throw new SpecError(`${label}: "wells" must be one of: ${PLATE_SIZES.join(', ')}`)
  if (o.labelPoints !== undefined) {
    const ok = Array.isArray(o.labelPoints) && o.labelPoints.every((point) => isRecord(point) && typeof point.x === 'number' && typeof point.y === 'number' && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)
    if (!ok) throw new SpecError(`${label}: "labelPoints" must be a list of points like {"x": 0.5, "y": 0.5} (shares of the icon's width and height, 0 to 1)`)
  }
  for (const key of ['insetAt', 'markerAt'] as const) {
    const point = o[key]
    if (point !== undefined && !(isRecord(point) && typeof point.x === 'number' && typeof point.y === 'number')) throw new SpecError(`${label}: "${key}" must be a point like {"x": 10, "y": 20}`)
  }
  if (o.kinds !== undefined) {
    if (!Array.isArray(o.kinds) || o.kinds.length === 0) throw new SpecError(`${label}: "kinds" must be a list of {"name", "marker"}`)
    o.kinds.forEach((each, i) => {
      if (!isRecord(each) || typeof each.name !== 'string') throw new SpecError(`${label}: kinds[${i}] needs a "name"`)
      if (each.marker !== undefined) oneOf(`${label}: kinds[${i}]`, 'marker', each.marker, MARKERS)
    })
  }
  if (o.events !== undefined) {
    if (!Array.isArray(o.events) || o.events.length === 0) throw new SpecError(`${label}: "events" must be a list of {"kind", "day"}`)
    const names = (o.kinds ?? []).map((each) => each.name)
    o.events.forEach((each, i) => {
      const where = `${label}: events[${i}]`
      if (!isRecord(each)) throw new SpecError(`${where} must be {"kind": 0, "day": 3}`)
      needNumber(where, 'day', each.day)
      if (typeof each.kind === 'string') {
        if (o.kinds !== undefined && !names.includes(each.kind)) {
          const guess = closest(each.kind, names)
          throw new SpecError(`${where} names the kind "${each.kind}", which is not in "kinds"${guess ? `; did you mean "${guess}"?` : ''}`)
        }
      } else needNumber(where, 'kind', each.kind)
    })
  }
  if (o.phases !== undefined) {
    if (!Array.isArray(o.phases)) throw new SpecError(`${label}: "phases" must be a list of {"name", "end"}`)
    o.phases.forEach((each, i) => {
      if (!isRecord(each) || typeof each.name !== 'string') throw new SpecError(`${label}: phases[${i}] needs a "name" and an "end" day`)
      needNumber(`${label}: phases[${i}]`, 'end', each.end)
    })
  }
  if (o.conditions !== undefined) {
    if (!Array.isArray(o.conditions) || o.conditions.length === 0) throw new SpecError(`${label}: "conditions" must be a list of {"name", "color", "short"}`)
    o.conditions.forEach((each, i) => {
      if (!isRecord(each) || typeof each.name !== 'string') throw new SpecError(`${label}: conditions[${i}] needs a "name"`)
      if (each.color !== undefined) needColor(`${label}: conditions[${i}]`, 'color', each.color)
    })
  }
  if (o.paint !== undefined) {
    if (!Array.isArray(o.paint)) throw new SpecError(`${label}: "paint" must be a list of {"condition", "wells"}`)
    const known = (o.conditions ?? []).flatMap((each) => [each.id, each.name].filter((value): value is string => value !== undefined))
    o.paint.forEach((each, i) => {
      const where = `${label}: paint[${i}]`
      if (!isRecord(each) || typeof each.condition !== 'string') throw new SpecError(`${where} needs a "condition" (an id or name from "conditions")`)
      if (o.conditions !== undefined && !known.includes(each.condition)) {
        const guess = closest(each.condition, known)
        throw new SpecError(`${where}: the condition "${each.condition}" is not in "conditions"${guess ? `; did you mean "${guess}"?` : ''}`)
      }
      needStrings(where, 'wells', each.wells)
      for (const range of each.wells) if (!/^[A-P]\d{1,2}(:[A-P]\d{1,2})?$/.test(range)) throw new SpecError(`${where}: "${range}" is not a well ("C4") or a range ("B2:G11")`)
    })
  }
  if (o.rows !== undefined) {
    if (!Array.isArray(o.rows) || o.rows.length === 0) throw new SpecError(`${label}: "rows" must be a list of {"label", "icon" or "color"}`)
    o.rows.forEach((each, i) => {
      if (!isRecord(each) || typeof each.label !== 'string') throw new SpecError(`${label}: rows[${i}] needs a "label"`)
      if (each.color !== undefined) needColor(`${label}: rows[${i}]`, 'color', each.color)
    })
  }
  if (kind === 'sequence' || kind === 'cycle' || kind === 'branching' || kind === 'pathway') {
    if (o.steps !== undefined && o.contents !== undefined && o.contents.length > o.steps) throw new SpecError(`${label}: "contents" has ${o.contents.length} items but "steps" is ${o.steps}`)
    if (o.steps !== undefined && o.steps < 1) throw new SpecError(`${label}: a ${kind} block needs at least one step`)
  }
  if (kind === 'branching' && o.steps !== undefined && (o.steps < 3 || o.steps > 6)) throw new SpecError(`${label}: a branching has a start and 2 to 5 arms, so "steps" is 3 to 6`)
}

export type Run = { text: string; italic?: boolean; bold?: boolean; script?: 'sub' | 'super' }

export function parseMarkup(source: string, where = 'text'): Run[] {
  const runs: Run[] = []
  const add = (text: string, look: Omit<Run, 'text'>) => {
    if (text === '') return
    const last = runs.at(-1)
    if (last && last.italic === look.italic && last.bold === look.bold && last.script === look.script) last.text += text
    else runs.push({ text, ...look })
  }
  const walk = (text: string, script: Run['script'], inScript: boolean) => {
    let italic = false
    let bold = false
    const look = (): Omit<Run, 'text'> => ({ ...(italic && { italic: true }), ...(bold && { bold: true }), ...(script && { script }) })
    let plain = ''
    const flush = () => {
      add(plain, look())
      plain = ''
    }
    for (let i = 0; i < text.length; i++) {
      const char = text.charAt(i)
      if (char === '\\' && i + 1 < text.length) {
        plain += text.charAt(++i)
      } else if (char === '*') {
        flush()
        if (text.charAt(i + 1) === '*') {
          bold = !bold
          i++
        } else italic = !italic
      } else if ((char === '^' || char === '_') && text.charAt(i + 1) === '{') {
        if (inScript) throw new SpecError(`${where}: a ${char === '^' ? 'superscript' : 'subscript'} can't sit inside another script ("${source}")`)
        const close = text.indexOf('}', i + 2)
        if (close === -1) throw new SpecError(`${where}: "${char}{" is never closed with "}" in "${source}"`)
        flush()
        const inner = text.slice(i + 2, close)
        const around = { italic, bold }
        const start = runs.length
        walk(inner, char === '^' ? 'super' : 'sub', true)
        for (const run of runs.slice(start)) {
          if (around.italic) run.italic = true
          if (around.bold) run.bold = true
        }
        i = close
      } else plain += char
    }
    if (italic || bold) throw new SpecError(`${where}: a "*" is never closed in "${source}" (write \\* for a plain asterisk)`)
    flush()
  }
  walk(source, undefined, false)
  return runs
}

export const plainText = (runs: readonly Run[]): string => runs.map((run) => run.text).join('')
