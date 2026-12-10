import { i18n } from '@biofigure-lab/i18n'
import type { PropertyBarItem } from '@biofigure-lab/ui/components/mobile-editor/PropertyBar'
import {
  ALargeSmall,
  Asterisk,
  LetterText,
  Captions,
  Tag,
  Brackets,
  ChartColumn,
  Circle,
  Grid3x3,
  Palette,
  PaintBucket,
  Shapes,
  SlidersHorizontal,
  Sigma,
  SquareDashed,
  Table,
  Type,
  Highlighter,
  CaseSensitive,
  Ruler,
  TextCursorInput,
  type LucideIcon,
} from 'lucide-react'

export function rowName(id: string): string {
  if (!/^[\w’ ()&/=-]+$/.test(id)) return id
  const lookup = i18n.t as unknown as (key: string, options: object) => string
  return lookup(`bar.rows.${id}`, { ns: 'properties', defaultValue: id })
}

const TEXT_SIZE = 'Text size'

export const PROPERTIES = 'Properties'

export const EDIT_TEXT = 'Edit text'

const OWN_ITEM: Record<string, LucideIcon> = {
  [EDIT_TEXT]: TextCursorInput,
  Color: Palette,
  Colors: Palette,
  'Line color': Palette,
  Letters: CaseSensitive,
  Shape: Shapes,
  Preset: Palette,
  Fill: PaintBucket,
  Outline: SquareDashed,
  Highlight: Highlighter,
  Font: Type,
  Symbols: Sigma,
  Kind: ChartColumn,
  Data: Table,
  Layout: Grid3x3,
  Look: Circle,
  Bracket: Brackets,
  Axes: Ruler,
  [TEXT_SIZE]: ALargeSmall,
  Statistics: Asterisk,
  Labels: Captions,
  'Label text': Tag,
}

export const TYPE_TEXT = 'Type text'
const SHAPE_LAYOUT = 'Shape layout'
const SHAPE_TEXT_SPACING = 'Text spacing'
const SHAPE_TEXT_JOINS: Record<string, string> = {
  'Long text': SHAPE_LAYOUT,
  'Text side': SHAPE_LAYOUT,
  Align: SHAPE_LAYOUT,
  Corners: SHAPE_LAYOUT,
  Opacity: SHAPE_LAYOUT,
  'Line spacing': SHAPE_TEXT_SPACING,
  'Letter spacing': SHAPE_TEXT_SPACING,
}
const SHAPE_TEXT_ITEMS: Record<string, { label: string; icon: LucideIcon }> = {
  [TYPE_TEXT]: { label: 'Add text', icon: TextCursorInput },
  [SHAPE_LAYOUT]: { label: 'Layout', icon: SlidersHorizontal },
  [SHAPE_TEXT_SPACING]: { label: 'Spacing', icon: LetterText },
  Color: { label: 'Text color', icon: Palette },
}

const JOINS: Record<string, string> = {
  'Color mode': 'Color',
  'Show text': 'Label text',
  Lines: 'Label text',
  Templates: 'Colors',
  'X axis': 'Axes',
  'Y axis': 'Axes',
  Range: 'Axes',
  Unit: 'Axes',
  'Tick labels': 'Axes',
  Test: 'Statistics',
  'Test note': 'Statistics',
  Against: 'Statistics',
  Correction: 'Statistics',
  'Welch’s': 'Statistics',
  'Effect size': 'Statistics',
  'Show ns': 'Statistics',
  Fit: 'Statistics',
  'Fit band': 'Statistics',
  'Fit note': 'Statistics',
  'EC50 guide': 'Statistics',
  Letter: 'Letters',
  'Letter style': 'Letters',
  'Letter weight': 'Letters',
  'Letter size': 'Letters',
  Numbering: 'Letters',
}

const TEXT_JOINS: Record<string, string> = {
  'Font size': TEXT_SIZE,
  Weight: TEXT_SIZE,
  Style: TEXT_SIZE,
}
const TEXT_REST = 'Layout'

const CHART_JOINS: Record<string, string> = {
  'Error bars': 'Kind',
  'Inside bar': 'Kind',
  'Sort bars': 'Kind',
  'Color by lines': 'Colors',
  'Error style': 'Kind',
  Replicates: 'Kind',
  Name: 'Labels',
  'Under chart': 'Labels',
  Legend: 'Labels',
  'Text size': 'Font',
  Axis: 'Axes',
  Title: 'Axes',
  Frame: 'Axes',
  Grid: 'Axes',
  Ticks: 'Axes',
  Scale: 'Axes',
  'Reference lines': 'Axes',
  Break: 'Axes',
  'Bin width': 'Kind',
  'Bars show': 'Kind',
  'Density line': 'Kind',
  Groups: 'Kind',
  Overlap: 'Kind',
  'KS test': 'Statistics',
  'Dots 1': 'Colors',
  'Dots 2': 'Colors',
  'Dots 3': 'Colors',
  'Fold cut-off': 'Statistics',
  'p cut-off': 'Statistics',
  'Cut-off lines': 'Statistics',
  'Top genes': 'Statistics',
  'Named genes': 'Statistics',
  Significance: 'Statistics',
  Suggestive: 'Statistics',
  'Significance lines': 'Statistics',
  'Top variants': 'Statistics',
  Difference: 'Statistics',
  'Printed values': 'Statistics',
  'X range': 'Axes',
  'Censor ticks': 'Kind',
  'CI band': 'Kind',
  'At risk': 'Kind',
  Percent: 'Axes',
  'Log-rank': 'Statistics',
  Measure: 'Kind',
  Overall: 'Kind',
  Values: 'Kind',
  'Tick colors': 'Colors',
  'Tick color': 'Colors',
  'Tick height': 'Colors',
  'Tick thickness': 'Colors',
  'Time range': 'Axes',
  'Stimulus lines': 'Axes',
  'Stimulus window': 'Axes',
  'Window color': 'Axes',
  Bands: 'Colors',
  'Band strength': 'Colors',
  'Node width': 'Axes',
  'Node gap': 'Axes',
  Ends: 'Axes',
  Names: 'Axes',
  Amounts: 'Axes',
  'Color scale': 'Colors',
  'Color bar title': 'Colors',
  Columns: 'Statistics',
  'Size legend': 'Statistics',
  Ellipses: 'Statistics',
  'Ellipse fill': 'Statistics',
}
const SANKEY_NODE = 'Node: '

const HEATMAP_JOINS: Record<string, string> = {
  Values: 'Colors',
  Scale: 'Colors',
  'Color range': 'Colors',
  Center: 'Colors',
  Symmetric: 'Colors',
  'Cell values': 'Colors',
  Decimals: 'Colors',
  'Color bar': 'Colors',
  'Bar title': 'Colors',
  'Row title': 'Axes',
  'Column title': 'Axes',
  Names: 'Axes',
  'Row z-score': 'Axes',
  'Cluster rows': 'Axes',
  'Cluster columns': 'Axes',
  Distance: 'Axes',
  Linkage: 'Axes',
}

const vennJoin = (short: string) => (/^(Sets|Input|Circle sizes|Set [ABC]|Region [ABC]+|List [ABC])$/.test(short) ? 'Data' : undefined)

const XY_JOINS: Record<string, string> = {
  'Color by': 'Colors',
  'Size by': 'Colors',
  'Largest dot': 'Colors',
  Scale: 'Colors',
  'Color range': 'Colors',
  Center: 'Colors',
  'Y scale': 'Axes',
  'X scale': 'Axes',
  'y = x': 'Axes',
  'X range': 'Axes',
}
const XY_DOTS = 'Dots: '

const TABLE_JOINS: Record<string, string> = { Look: 'Layout', Lines: 'Layout', Header: 'Layout', 'Text size': 'Font', 'Text color': 'Font' }
const TABLE_STYLE = 'Style'
const TABLE_TEXT = 'Text'

export type SettingGroup = PropertyBarItem & { rows: string[] }

export type BarSet = 'shape' | 'text'

const SHAPE_TEXT_IDS = new Set([TYPE_TEXT, 'Font', TEXT_SIZE, 'Color', 'Highlight', SHAPE_TEXT_SPACING, 'Symbols'])

export function shapeBarSets(groups: readonly SettingGroup[]): (Record<BarSet, SettingGroup[]> & { direct: SettingGroup[] }) | undefined {
  if (!groups.some((group) => group.id === TYPE_TEXT)) return undefined
  const direct = groups.filter((group) => group.id === SHAPE_LAYOUT)
  const rest = groups.filter((group) => group.id !== SHAPE_LAYOUT)
  return { shape: rest.filter((group) => !SHAPE_TEXT_IDS.has(group.id)), text: rest.filter((group) => SHAPE_TEXT_IDS.has(group.id)), direct }
}

export const BAR_SET_ITEMS: readonly PropertyBarItem[] = [
  { id: 'set:shape', get label() { return rowName('Shape') }, icon: Shapes, opensItems: true },
  { id: 'set:text', get label() { return rowName('Text') }, icon: Type, opensItems: true },
]

const isColor = (name: string) => /colou?r|fill|outline/i.test(name) && !(name in JOINS)

export const shortName = (name: string) => name.replace(/\s*\(.*\)\s*$/, '')

export function settingGroups(names: readonly string[]): SettingGroup[] {
  const groups: SettingGroup[] = []
  const text = names.includes('Font size')
  const chart = names.includes('Kind')
  const heatmap = chart && names.includes('Values')
  const xy = chart && names.includes('Color by')
  const venn = chart && names.includes('Input')
  const table = names.includes('Look')
  const shape = names.includes(TYPE_TEXT)
  for (const name of names) {
    const short = shortName(name)
    const id = (shape ? (SHAPE_TEXT_JOINS[short] ?? (short === TYPE_TEXT ? TYPE_TEXT : undefined)) : undefined) ?? (text ? TEXT_JOINS[short] : undefined) ?? (heatmap ? HEATMAP_JOINS[short] : undefined) ?? (venn ? vennJoin(short) : undefined) ?? (xy ? (short.startsWith(XY_DOTS) ? 'Colors' : XY_JOINS[short]) : undefined) ?? (chart ? (short.startsWith(SANKEY_NODE) ? 'Colors' : CHART_JOINS[short]) : undefined) ?? (table ? TABLE_JOINS[short] : undefined) ?? JOINS[short] ?? (short in OWN_ITEM || isColor(short) ? short : PROPERTIES)
    const group = groups.find((each) => each.id === id)
    if (group) group.rows.push(name)
    else {
      const own = shape ? SHAPE_TEXT_ITEMS[id] : undefined
      groups.push({ id, label: rowName(own?.label ?? (id === TEXT_SIZE ? 'Size' : id)), icon: own?.icon ?? OWN_ITEM[id] ?? (isColor(id) ? PaintBucket : SlidersHorizontal), rows: [name] })
    }
  }
  const small = groups.findIndex((each) => each.id === PROPERTIES)
  if (small !== -1) groups.push(...groups.splice(small, 1))
  for (const group of groups) if (group.id === PROPERTIES && group.rows.length === 1) group.label = rowName(shortName(group.rows[0] ?? group.label))
  const rest = groups.find((each) => each.id === PROPERTIES)
  if (text && !shape && rest && rest.rows.length > 1) rest.label = rowName(TEXT_REST)
  const style = table && groups.find((each) => each.id === 'Layout')
  if (style && style.rows.length > 1) style.label = rowName(TABLE_STYLE)
  const nodes = chart && names.includes('Node width') && groups.find((each) => each.id === 'Axes')
  if (nodes) nodes.label = i18n.t('sankey.sectionNodes', { ns: 'properties' })
  const words = table && groups.find((each) => each.id === 'Font')
  if (words && words.rows.length > 1) words.label = rowName(TABLE_TEXT)
  return groups
}
