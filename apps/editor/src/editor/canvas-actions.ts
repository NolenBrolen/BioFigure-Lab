import { tFor } from '@biofigure-lab/i18n'
import type { MenuAction, MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { QuickAction, QuickActionGroup, QuickButtonAction } from '@biofigure-lab/ui/components/quick-actions/QuickActions'
import { StyleSwatch } from '@biofigure-lab/ui/components/quick-actions/StyleSwatch'
import { ArrowEnds, ChartPencil, ColumnLeft, ColumnRight, DeleteColumn, DeleteRow, FrameCard, RowAbove, RowBelow, TableColumn, TableRow } from '@biofigure-lab/ui/lib/quick-action-icons'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignCenter,
  AlignHorizontalSpaceAround,
  AlignLeft,
  AlignVerticalJustifyCenter,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  BookmarkPlus,
  Plus,
  Unlink,
  createLucideIcon,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Columns3,
  Rows3,
  TableCellsMerge,
  TableCellsSplit,
  Bold,
  BoxSelect,
  ChevronLeft,
  EyeOff,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Crop,
  Group,
  Italic,
  Layers,
  Strikethrough,
  Underline,
  Lock,
  LockOpen,
  MoreHorizontal,
  Scissors,
  Subscript,
  Superscript,
  TextCursorInput,
  Trash2,
  Ungroup,
} from 'lucide-react'
import { createElement, type ReactNode } from 'react'

import type { AlignEdge } from './arrange'
import { isHorizontal } from '@biofigure-lab/ui/lib/graph-kinds'
import { groupColor, type ChartData, type TextRole } from './chart-model'
import { canAddStep, familyOf } from './process-looks'
import type { FigureCanvas, SelectionInfo } from './FigureCanvas'

const tc = tFor('canvas')

export type Commands = Pick<
  FigureCanvas,
  'cut' | 'copy' | 'paste' | 'reverseArrows' | 'duplicate' | 'deleteSelection' | 'arrange' | 'group' | 'ungroup' | 'toggleLock' | 'align' | 'distribute' | 'selectAll' | 'change' | 'changeText' | 'tableCommand' | 'editCell' | 'updateChart' | 'letGoOfChartPart' | 'startCrop'
>

type Kind = SelectionInfo['kind']

export type WidgetKind = 'frame' | 'frame-style' | 'style' | 'arrow-style' | 'ends' | 'row' | 'column' | 'group-color'

function widgetAction(options: QuickActionOptions, kind: WidgetKind, label: string, icon: QuickButtonAction['icon'], extra: Partial<QuickButtonAction> = {}): QuickAction[] {
  const draw = options.widget
  if (!draw) return []
  return [{ id: kind, label, icon, ...extra, widget: { title: label, content: (close) => draw(kind, close) } }]
}

export type QuickActionOptions = {
  onMore: (button: HTMLElement) => void
  widget?: (kind: WidgetKind, close: () => void) => ReactNode
  onEditData?: () => void
  phone?: boolean
  sequences?: SequenceActions
  onSaveBlock?: () => void
  onFrameTogether?: () => void
}

export type SequenceActions = {
  makeRow: () => void
  addStep: () => void
  setDirection: (direction: 'across' | 'down') => void
  detach: () => void
  addEvent: () => void
  detachTimeline: () => void
  swapSides: () => void
}

const RowOfThree = createLucideIcon('row-of-three', [
  ['rect', { x: '2', y: '8', width: '5', height: '8', rx: '1', key: 'a' }],
  ['rect', { x: '9.5', y: '8', width: '5', height: '8', rx: '1', key: 'b' }],
  ['rect', { x: '17', y: '8', width: '5', height: '8', rx: '1', key: 'c' }],
])

const kindQuickActions: Partial<Record<Kind, (selection: SelectionInfo, commands: Commands, options: QuickActionOptions) => QuickAction[]>> = {
  line: (selection, commands, options) => {
    const look = selection.arrowLook
    if (!look) return []
    return [
      ...(look.start !== look.end ? [{ id: 'reverse', label: tc('actions.reverse'), icon: ArrowLeftRight, onClick: () => commands.reverseArrows() }] : []),
      ...widgetAction(options, 'ends', tc('actions.ends'), ArrowEnds),
      ...widgetAction(options, 'arrow-style', tc('actions.style'), StyleSwatch),
    ]
  },
  shape: (_, __, options) => widgetAction(options, 'style', tc('actions.style'), StyleSwatch),
  multiple: (selection, commands, options) => {
    const { sequences, onFrameTogether } = options
    return [
      { id: 'group', label: tc('actions.group'), icon: Group, shortcut: 'Mod+G', onClick: () => commands.group() },
      ...(sequences && selection.canMakeRow ? [{ id: 'row', label: tc('actions.makeRow'), icon: RowOfThree, onClick: () => sequences.makeRow() }] : []),
      ...(onFrameTogether && selection.canFrameTogether ? [{ id: 'frame', label: tc('actions.frame'), icon: FrameCard, onClick: () => onFrameTogether() }] : []),
    ]
  },
  sequence: (selection, _, options) => {
    const sequences = options.sequences
    if (!sequences) return []
    if (selection.abstract) return [{ id: 'detach', label: tc('actions.detach'), icon: Unlink, onClick: () => sequences.detach() }]
    if (selection.comparison)
      return [
        { id: 'swap-sides', label: tc('actions.swapSides'), icon: ArrowLeftRight, onClick: () => sequences.swapSides() },
        { id: 'detach', label: tc('actions.detach'), icon: Unlink, onClick: () => sequences.detach() },
      ]
    const across = selection.sequence?.direction !== 'down'
    const family = familyOf(selection.sequence?.look ?? 'arrows')
    const steps = selection.sequence?.steps ?? 0
    return [
      ...(canAddStep(family, steps) ? [{ id: 'add-step', label: family === 'branch' ? tc('actions.addArm') : tc('actions.addStep'), icon: Plus, onClick: () => sequences.addStep() }] : []),
      ...(family === 'sequence' && !selection.pathway ? [{ id: 'direction', label: across ? tc('actions.across') : tc('actions.down'), icon: across ? ArrowRight : ArrowDown, onClick: () => sequences.setDirection(across ? 'down' : 'across') }] : []),
      { id: 'detach', label: tc('actions.detach'), icon: Unlink, onClick: () => sequences.detach() },
    ]
  },
  timeline: (_, __, options) => {
    const sequences = options.sequences
    if (!sequences) return []
    return [
      { id: 'add-event', label: tc('actions.addEvent'), icon: Plus, onClick: () => sequences.addEvent() },
      { id: 'detach', label: tc('actions.detach'), icon: Unlink, onClick: () => sequences.detachTimeline() },
    ]
  },
  group: (_, commands) => [{ id: 'ungroup', label: tc('actions.ungroup'), icon: Ungroup, shortcut: 'Mod+Shift+G', onClick: () => commands.ungroup() }],
  icon: (selection, _, options) =>
    selection.frame === undefined
      ? []
      : [
          ...widgetAction(options, 'frame', tc('actions.frame'), FrameCard, { pressed: selection.frame !== null }),
          ...(selection.frame ? widgetAction(options, 'frame-style', tc('actions.style'), StyleSwatch) : []),
        ],
  picture: (_, commands) => [{ id: 'crop', label: tc('actions.crop'), icon: Crop, onClick: () => commands.startCrop() }],
  chart: (selection, commands, options) => {
    if (selection.chartPart && selection.chart) return chartPartActions(selection.chartPart, selection.chart, commands, options)
    const onEditData = options.onEditData
    return onEditData ? [{ id: 'edit-data', label: tc('actions.editData'), icon: ChartPencil, onClick: () => onEditData() }] : []
  },
  table: (selection, commands, options) => {
    if (!selection.table?.picked) {
      return [
        { id: 'row-below', label: tc('actions.addRow'), icon: RowBelow, onClick: () => commands.tableCommand('row-below') },
        { id: 'col-right', label: tc('actions.addColumn'), icon: ColumnRight, onClick: () => commands.tableCommand('col-right') },
      ]
    }
    return [...widgetAction(options, 'row', tc('actions.row'), TableRow), ...widgetAction(options, 'column', tc('actions.column'), TableColumn)]
  },
}

type Align = ChartData['titleAlign']

function alignButtons(on: Align, set: (align: Align) => void, names: [string, string, string] = [tc('actions.left'), tc('actions.center'), tc('actions.right')], icons: QuickButtonAction['icon'][] = [AlignLeft, AlignCenter, AlignRight]): QuickAction[] {
  return (['left', 'center', 'right'] as const).map((align, i) => ({ id: align, label: names[i] ?? align, icon: icons[i] ?? AlignLeft, pressed: on === align, onClick: () => set(align) }))
}

export const groupsHaveColors = (chart: ChartData): boolean => !['heatmap', 'xy', 'xy-line', 'area-stacked', 'line', 'slope', 'volcano', 'manhattan', 'bland-altman', 'dot-plot', 'ellipses', 'sankey'].includes(chart.kind)

function chartPartActions(part: TextRole, chart: ChartData, commands: Commands, options: QuickActionOptions): QuickAction[] {
  const set = (patch: Partial<ChartData>) => commands.updateChart((current) => ({ ...current, ...patch }))
  const own: QuickAction[] = []
  switch (part.kind) {
    case 'title':
      own.push(
        { id: 'above', label: tc('actions.above'), icon: ArrowUpToLine, pressed: chart.titlePosition === 'top', onClick: () => set({ titlePosition: 'top' }) },
        { id: 'below', label: tc('actions.below'), icon: ArrowDownToLine, pressed: chart.titlePosition === 'bottom', onClick: () => set({ titlePosition: 'bottom' }) },
        ...alignButtons(chart.titleAlign, (titleAlign) => set({ titleAlign })),
      )
      break
    case 'yTitle':
      own.push(
        ...(isHorizontal(chart.kind)
          ? alignButtons(chart.yTitleAlign, (yTitleAlign) => set({ yTitleAlign }))
          : alignButtons(chart.yTitleAlign, (yTitleAlign) => set({ yTitleAlign }), [tc('actions.bottom'), tc('actions.middle'), tc('actions.top')], [ArrowDownToLine, AlignVerticalJustifyCenter, ArrowUpToLine])),
      )
      break
    case 'caption':
      own.push(...alignButtons(chart.captionAlign, (captionAlign) => set({ captionAlign })))
      break
    case 'legend':
      own.push({ id: 'hide-legend', label: tc('actions.hideLegend'), icon: EyeOff, onClick: () => set({ legend: false }) })
      break
    case 'group':
      if (groupsHaveColors(chart)) own.push(...widgetAction(options, 'group-color', tc('actions.color'), GroupColorSwatch(groupColor(chart, part.index))))
      break
    default:
  }
  return own
}

const GroupColorSwatch =
  (color: string): QuickButtonAction['icon'] =>
  ({ className }) =>
    createElement('span', { 'aria-hidden': 'true', className: `${className ?? ''} rounded-full border border-black/20`, style: { background: color } })

const kindMenuSections: Partial<Record<Kind, (selection: SelectionInfo, commands: Commands) => MenuSection[]>> = {
  table: (selection, commands) => {
    const noCell = !selection.table?.picked
    const canUnmerge = selection.table?.canUnmerge && !selection.table.canMerge
    const sections: MenuSection[] = [
      {
        label: tc('actions.rowsAndColumns'),
        showLabel: true,
        actions: [
          { disabled: noCell, label: tc('actions.addRowAbove'), icon: RowAbove, onClick: () => commands.tableCommand('row-above') },
          { disabled: noCell, label: tc('actions.addRowBelow'), icon: RowBelow, onClick: () => commands.tableCommand('row-below') },
          { disabled: noCell, label: tc('actions.addColumnLeft'), icon: ColumnLeft, onClick: () => commands.tableCommand('col-left') },
          { disabled: noCell, label: tc('actions.addColumnRight'), icon: ColumnRight, onClick: () => commands.tableCommand('col-right') },
          { disabled: noCell, label: tc('actions.deleteRow'), icon: DeleteRow, onClick: () => commands.tableCommand('delete-rows') },
          { disabled: noCell, label: tc('actions.deleteColumn'), icon: DeleteColumn, onClick: () => commands.tableCommand('delete-cols') },
          { label: tc('actions.evenColumns'), icon: Columns3, onClick: () => commands.tableCommand('even-cols') },
          { label: tc('actions.evenRows'), icon: Rows3, onClick: () => commands.tableCommand('even-rows') },
        ],
      },
      {
        label: tc('actions.cells'),
        showLabel: true,
        actions: [
          { label: tc('actions.editCell'), icon: TextCursorInput, disabled: noCell, onClick: () => commands.editCell() },
          canUnmerge
            ? { label: tc('actions.unmergeCells'), icon: TableCellsSplit, onClick: () => commands.tableCommand('unmerge') }
            : { label: tc('actions.mergeCells'), icon: TableCellsMerge, disabled: !selection.table?.canMerge, onClick: () => commands.tableCommand('merge') },
        ],
      },
    ]
    return selection.locked ? sections.map((section) => ({ ...section, actions: section.actions.map((action) => ({ ...action, disabled: true })) })) : sections
  },
}

function textRangeQuickActions(selection: SelectionInfo, commands: Commands): QuickActionGroup[] {
  const text = selection.text
  if (!text) return []
  const script = (pressed: 'sub' | 'super') => void commands.changeText({ script: text.script === pressed ? 'none' : pressed })
  return [
    {
      id: 'style',
      actions: [
        { id: 'bold', label: tc('actions.bold'), icon: Bold, shortcut: 'Mod+B', pressed: text.bold, onClick: () => void commands.changeText({ bold: !text.bold }) },
        { id: 'italic', label: tc('actions.italic'), icon: Italic, shortcut: 'Mod+I', pressed: text.italic, onClick: () => void commands.changeText({ italic: !text.italic }) },
        { id: 'subscript', label: tc('actions.subscript'), icon: Subscript, shortcut: 'Mod+=', pressed: text.script === 'sub', onClick: () => script('sub') },
        { id: 'superscript', label: tc('actions.superscript'), icon: Superscript, shortcut: 'Mod+Shift+=', pressed: text.script === 'super', onClick: () => script('super') },
        { id: 'underline', label: tc('actions.underline'), icon: Underline, shortcut: 'Mod+U', pressed: text.underline, onClick: () => void commands.changeText({ underline: !text.underline }) },
        { id: 'strikethrough', label: tc('actions.strikethrough'), icon: Strikethrough, pressed: text.strikethrough, onClick: () => void commands.changeText({ strikethrough: !text.strikethrough }) },
      ],
    },
    { id: 'color', actions: [{ id: 'color', label: tc('actions.color'), swatch: 'fill', color: text.color, onColor: (color) => void commands.changeText({ color }) }] },
  ]
}

export function quickActionGroups(selection: SelectionInfo, commands: Commands, options: QuickActionOptions): QuickActionGroup[] {
  if (selection.textRange) return textRangeQuickActions(selection, commands)
  const more: QuickActionGroup = { id: 'more', actions: [{ id: 'more', label: tc('actions.moreActions'), icon: MoreHorizontal, onClick: options.onMore }] }
  const lock: QuickActionGroup = { id: 'lock', actions: [lockAction(selection, commands)] }
  if (selection.locked) return [lock, more]
  const groups: QuickActionGroup[] = []
  if (selection.kind === 'chart' && selection.chartPart && selection.chart) groups.push({ id: 'back', actions: [{ id: 'chart', label: tc('actions.chart'), icon: ChevronLeft, onClick: () => commands.letGoOfChartPart() }] })
  const own = kindQuickActions[selection.kind]?.(selection, commands, options) ?? []
  if (own.length > 0) groups.push({ id: 'kind', actions: own })
  if (options.phone) {
    groups.push({
      id: 'edit',
      actions: [
        { id: 'duplicate', label: tc('actions.duplicate'), icon: CopyPlus, shortcut: 'Mod+D', onClick: () => void commands.duplicate() },
        { id: 'delete', label: tc('actions.delete'), icon: Trash2, shortcut: tc('actions.delete'), danger: true, onClick: () => commands.deleteSelection() },
      ],
    })
  }
  if (options.onSaveBlock && canSaveAsBlock(selection)) groups.push({ id: 'save-block', actions: [{ id: 'save-block', label: tc('actions.saveAsBlock'), icon: BookmarkPlus, onClick: options.onSaveBlock }] })
  groups.push(lock, more)
  return groups
}

const SAVABLE_KINDS: ReadonlySet<Kind> = new Set<Kind>(['group', 'multiple'])

export const canSaveAsBlock = (selection: SelectionInfo): boolean => !selection.locked && !selection.textRange && !selection.loneBlock && SAVABLE_KINDS.has(selection.kind)

function lockAction(selection: SelectionInfo, commands: Commands): QuickAction {
  return {
    id: 'lock',
    label: selection.locked ? tc('actions.unlock') : tc('actions.lock'),
    icon: selection.locked ? LockOpen : Lock,
    shortcut: 'Mod+Shift+L',
    pressed: selection.locked,
    onClick: () => commands.toggleLock(),
  }
}

export const alignActions = (): { edge: AlignEdge; label: string; pageLabel: string; icon: typeof Lock }[] => [
  { edge: 'left', label: tc('actions.alignLeft'), pageLabel: tc('actions.alignLeftToPage'), icon: AlignStartVertical },
  { edge: 'center', label: tc('actions.alignCenter'), pageLabel: tc('actions.alignCenterToPage'), icon: AlignCenterVertical },
  { edge: 'right', label: tc('actions.alignRight'), pageLabel: tc('actions.alignRightToPage'), icon: AlignEndVertical },
  { edge: 'top', label: tc('actions.alignTop'), pageLabel: tc('actions.alignTopToPage'), icon: AlignStartHorizontal },
  { edge: 'middle', label: tc('actions.alignMiddle'), pageLabel: tc('actions.alignMiddleToPage'), icon: AlignCenterHorizontal },
  { edge: 'bottom', label: tc('actions.alignBottom'), pageLabel: tc('actions.alignBottomToPage'), icon: AlignEndHorizontal },
]

export function menuSections(selection: SelectionInfo | null, commands: Commands, canPaste: boolean): MenuSection[] {
  const paste = { label: tc('actions.paste'), icon: ClipboardPaste, shortcut: 'Mod+V', disabled: !canPaste, onClick: () => void commands.paste() }
  if (!selection) {
    return [{ label: tc('actions.page'), actions: [paste, { label: tc('actions.selectAll'), icon: BoxSelect, shortcut: 'Mod+A', onClick: () => commands.selectAll() }] }]
  }
  const { locked } = selection
  return [
    {
      label: locked ? tc('actions.lockedHeading') : tc('actions.edit'),
      showLabel: locked,
      actions: [
        { label: tc('actions.cut'), icon: Scissors, shortcut: 'Mod+X', disabled: locked, onClick: () => void commands.cut() },
        { label: tc('actions.copy'), icon: Copy, shortcut: 'Mod+C', onClick: () => void commands.copy() },
        paste,
        { label: tc('actions.duplicate'), icon: CopyPlus, shortcut: 'Mod+D', onClick: () => void commands.duplicate() },
      ],
    },
    {
      label: tc('actions.arrange'),
      actions: [
        {
          label: tc('actions.arrange'),
          icon: Layers,
          submenu: [
            { label: tc('actions.bringToFront'), icon: ArrowUpToLine, shortcut: 'Mod+]', onClick: () => commands.arrange('front') },
            { label: tc('actions.bringForward'), icon: ArrowUp, shortcut: 'Mod+Shift+]', onClick: () => commands.arrange('forward') },
            { label: tc('actions.sendBackward'), icon: ArrowDown, shortcut: 'Mod+Shift+[', onClick: () => commands.arrange('backward') },
            { label: tc('actions.sendToBack'), icon: ArrowDownToLine, shortcut: 'Mod+[', onClick: () => commands.arrange('back') },
          ],
        },
      ],
    },
    ...(selection.count > 1 || selection.hasGroup
      ? [
          {
            label: tc('actions.group'),
            showLabel: true,
            actions: [
              ...(selection.count > 1 ? [{ label: tc('actions.group'), icon: Group, shortcut: 'Mod+G', onClick: () => commands.group() }] : []),
              ...(selection.hasGroup ? [{ label: tc('actions.ungroup'), icon: Ungroup, shortcut: 'Mod+Shift+G', disabled: locked, onClick: () => commands.ungroup() }] : []),
            ],
          },
        ]
      : []),
    ...(kindMenuSections[selection.kind]?.(selection, commands) ?? []),
    { label: tc('actions.remove'), actions: [{ label: tc('actions.delete'), icon: Trash2, shortcut: tc('actions.delete'), danger: true, disabled: locked, onClick: () => commands.deleteSelection() }] },
  ]
}

export function alignBarActions(selection: SelectionInfo, commands: Commands): MenuAction[] {
  const movable = selection.count - (selection.blockSteps ?? 0)
  const why = movable === 0 ? { disabled: true, disabledReason: tc('actions.stepsStayInPlace') } : {}
  const toPage = movable === 1 || selection.count === 1
  return [
    ...alignActions().map(({ edge, label, pageLabel, icon }) => ({ label: toPage ? pageLabel : label, icon, onClick: () => commands.align(edge), ...why })),
    { label: tc('actions.distributeHorizontally'), icon: AlignHorizontalSpaceAround, disabled: movable < 3, onClick: () => commands.distribute('horizontal'), ...why },
    { label: tc('actions.distributeVertically'), icon: AlignVerticalSpaceAround, disabled: movable < 3, onClick: () => commands.distribute('vertical'), ...why },
  ]
}
