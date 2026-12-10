import type { MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { QuickActionGroup } from '@biofigure-lab/ui/components/quick-actions/QuickActions'
import { describe, expect, it, vi } from 'vitest'

import { alignBarActions, menuSections, quickActionGroups, type Commands, type QuickActionOptions } from './canvas-actions'
import { createChart, groupColor, withGroupColor, type ChartData, type TextRole } from './chart-model'
import type { SelectionInfo } from './FigureCanvas'
import { DEFAULT_TEXT_STYLE } from './text-style'

const commands = (): Commands => ({
  cut: vi.fn(),
  copy: vi.fn(),
  paste: vi.fn(),
  reverseArrows: vi.fn(),
  duplicate: vi.fn(),
  deleteSelection: vi.fn(),
  arrange: vi.fn(),
  group: vi.fn(),
  ungroup: vi.fn(),
  toggleLock: vi.fn(),
  align: vi.fn(),
  distribute: vi.fn(),
  selectAll: vi.fn(),
  change: vi.fn(),
  tableCommand: vi.fn(),
  editCell: vi.fn(),
  changeText: vi.fn(),
  updateChart: vi.fn(),
  letGoOfChartPart: vi.fn(),
  startCrop: vi.fn(),
})

const selection = (extra: Partial<SelectionInfo> = {}): SelectionInfo => ({
  kind: 'shape',
  name: 'Rectangle',
  count: 1,
  hasGroup: false,
  locked: false,
  bounds: { left: 0, top: 0, width: 10, height: 10 },
  fill: '#ffffff',
  stroke: '#000000',
  strokeWidth: 1,
  opacity: 1,
  left: 0,
  top: 0,
  width: 10,
  height: 10,
  ...extra,
})

const labels = (groups: QuickActionGroup[]) => groups.flatMap((group) => group.actions.map((action) => action.label))
// Looks inside submenus too (Arrange).
const item = (sections: MenuSection[], label: string) => sections.flatMap((section) => section.actions.flatMap((action) => [action, ...(action.submenu ?? [])])).find((action) => action.label === label)

// The screen draws the widgets; here each widget is just its kind, to check which one a button opens.
const bar = (extra: Partial<SelectionInfo> = {}, run = commands(), options: Partial<QuickActionOptions> = {}) =>
  quickActionGroups(selection(extra), run, { onMore: vi.fn(), widget: (kind) => kind, ...options })
const button = (groups: QuickActionGroup[], label: string) => {
  const found = groups.flatMap((group) => group.actions).find((each) => each.label === label)
  if (!found || 'swatch' in found) throw new Error(`no ${label}`)
  return { ...found, click: () => found.onClick?.({} as HTMLElement), opens: found.widget?.content(vi.fn()) }
}

describe('quick actions', () => {
  it('gives every kind the same layout: its own actions, then Lock and More (BIO-82)', () => {
    expect(labels(bar())).toEqual(['Style', 'Lock', 'More actions'])
    expect(button(bar(), 'Style').opens).toBe('style')
    expect(labels(bar({ kind: 'text', text: DEFAULT_TEXT_STYLE }))).toEqual(['Lock', 'More actions'])
    expect(labels(bar({ kind: 'multiple', count: 2 }))).toEqual(['Group', 'Lock', 'More actions'])
    expect(labels(bar({ kind: 'group' }))).toEqual(['Ungroup', 'Lock', 'More actions'])
    // A picture's own action is Crop (BIO-28); its crop mode comes later, the button already asks for it.
    const run = commands()
    expect(labels(bar({ kind: 'picture' }, run))).toEqual(['Crop', 'Lock', 'More actions'])
    button(bar({ kind: 'picture' }, run), 'Crop').click()
    expect(run.startCrop).toHaveBeenCalledOnce()
    // No colors, Duplicate or Delete on desktop: the panel and the keyboard do those.
    expect(labels(bar({ kind: 'icon', frame: null }))).not.toContain('Delete')
  })

  it('offers Save as block for a group and several objects, just before Lock, but not for a placed block, one plain object, a locked one or highlighted text (BIO-77, BIO-162)', () => {
    const onSaveBlock = vi.fn()
    const saves = (extra: Partial<SelectionInfo>) => bar(extra, commands(), { onSaveBlock })
    expect(labels(saves({ kind: 'group' }))).toContain('Save as block')
    // A placed block is a block already (owner, BIO-162), also when selected together with what it holds.
    for (const kind of ['panel', 'sequence', 'timeline', 'callout', 'plate', 'legend', 'scalebar'] as const) expect(labels(saves({ kind }))).not.toContain('Save as block')
    expect(labels(saves({ kind: 'multiple', count: 4, loneBlock: true }))).not.toContain('Save as block')
    expect(labels(saves({ kind: 'multiple', count: 2 }))).toEqual(['Group', 'Save as block', 'Lock', 'More actions'])
    for (const kind of ['shape', 'icon', 'text', 'table', 'chart', 'space', 'chart-space'] as const) expect(labels(saves({ kind }))).not.toContain('Save as block')
    expect(labels(saves({ kind: 'group', locked: true }))).not.toContain('Save as block')
    expect(labels(saves({ kind: 'multiple', count: 2, textRange: true }))).not.toContain('Save as block')
    // No button without something to run it.
    expect(labels(bar({ kind: 'group' }))).not.toContain('Save as block')
    button(saves({ kind: 'group' }), 'Save as block').click()
    expect(onSaveBlock).toHaveBeenCalledOnce()
  })

  it('keeps Duplicate and Delete on phones, which have no keyboard', () => {
    const run = commands()
    const groups = bar({}, run, { phone: true })
    expect(labels(groups)).toEqual(['Style', 'Duplicate', 'Delete', 'Lock', 'More actions'])
    button(groups, 'Delete').click()
    expect(run.deleteSelection).toHaveBeenCalled()
  })

  it('grays what would change a locked table in its menu, and says why (BIO-154)', () => {
    const sections = menuSections(selection({ kind: 'table', locked: true }), commands(), true)
    expect(sections[0]).toMatchObject({ label: 'Locked: press Unlock to change', showLabel: true })
    for (const label of ['Cut', 'Delete', 'Add row below', 'Delete row', 'Delete column', 'Merge cells']) expect(item(sections, label)?.disabled, label).toBe(true)
    expect(item(sections, 'Copy')?.disabled).toBeFalsy()
  })

  it('shows only Unlock and More on a locked object', () => {
    const run = commands()
    const groups = bar({ kind: 'table', locked: true, table: { picked: true } as SelectionInfo['table'] }, run, { phone: true })
    expect(labels(groups)).toEqual(['Unlock', 'More actions'])
    button(groups, 'Unlock').click()
    expect(run.toggleLock).toHaveBeenCalled()
  })

  it('gives an arrow Reverse when its ends differ, Ends to pick either head, and Style for its colors', () => {
    const run = commands()
    const look = { route: 'straight', line: 'solid', start: 'none', end: 'filled', mid: 'none' } as const
    const groups = bar({ kind: 'line', arrowLook: look }, run)
    expect(labels(groups)).toEqual(['Reverse', 'Ends', 'Style', 'Lock', 'More actions'])
    button(groups, 'Reverse').click()
    expect(run.reverseArrows).toHaveBeenCalled()
    expect(button(groups, 'Ends').opens).toBe('ends')
    expect(button(groups, 'Style').opens).toBe('arrow-style')
    // Both ends alike: reversing would change nothing.
    expect(labels(bar({ kind: 'line', arrowLook: { ...look, end: 'none' } }))).toEqual(['Ends', 'Style', 'Lock', 'More actions'])
  })

  it('gives a chart Edit data, which opens its data', () => {
    const onEditData = vi.fn()
    const groups = bar({ kind: 'chart' }, commands(), { onEditData })
    expect(labels(groups)).toEqual(['Edit data', 'Lock', 'More actions'])
    button(groups, 'Edit data').click()
    expect(onEditData).toHaveBeenCalled()
  })

  describe('a picked part of a chart (BIO-84)', () => {
    const chart = createChart('bar', 'sem')
    const picked = (chartPart: TextRole, extra: Partial<ChartData> = {}, run = commands()) => bar({ kind: 'chart', chart: { ...chart, ...extra }, chartPart }, run, { onEditData: vi.fn() })
    /** What the chart becomes when the last update's change is applied to it. */
    const result = (run: Commands, start: ChartData = chart) => vi.mocked(run.updateChart).mock.calls.at(-1)![0](start)

    it('swaps the bar for the own actions of the name after a Chart button: Above and Below, then Left, Center and Right, one undo step each', () => {
      const run = commands()
      const groups = picked({ kind: 'title' }, { titlePosition: 'top', titleAlign: 'left' }, run)
      expect(labels(groups)).toEqual(['Chart', 'Above', 'Below', 'Left', 'Center', 'Right', 'Lock', 'More actions'])
      expect(groups.at(0)?.id).toBe('back')
      expect(groups.flatMap((group) => group.actions).filter((action) => 'pressed' in action && action.pressed).map((action) => action.label)).toEqual(['Above', 'Left'])
      button(groups, 'Below').click()
      expect(run.updateChart).toHaveBeenCalledTimes(1)
      expect(result(run).titlePosition).toBe('bottom')
      button(groups, 'Right').click()
      expect(result(run).titleAlign).toBe('right')
      button(groups, 'Chart').click()
      expect(run.letGoOfChartPart).toHaveBeenCalled()
    })

    it('names the three buttons of the y axis title by the axis: Bottom, Middle, Top upright, Left, Center, Right lying down', () => {
      const run = commands()
      const upright = picked({ kind: 'yTitle' }, {}, run)
      expect(labels(upright)).toEqual(['Chart', 'Bottom', 'Middle', 'Top', 'Lock', 'More actions'])
      button(upright, 'Top').click()
      expect(result(run).yTitleAlign).toBe('right')
      expect(labels(picked({ kind: 'yTitle' }, { kind: 'bar-h' }))).toEqual(['Chart', 'Left', 'Center', 'Right', 'Lock', 'More actions'])
      expect(labels(picked({ kind: 'xTitle' }))).toEqual(['Chart', 'Lock', 'More actions'])
    })

    it('hides the legend with one click', () => {
      const run = commands()
      const groups = picked({ kind: 'legend' }, { legend: true }, run)
      expect(labels(groups)).toEqual(['Chart', 'Hide legend', 'Lock', 'More actions'])
      button(groups, 'Hide legend').click()
      expect(result(run, { ...chart, legend: true }).legend).toBe(false)
    })

    it('gives a group name Color, which sets the color of that group even past the end of the colors list, and none where groups share a color', () => {
      expect(labels(picked({ kind: 'group', index: 1 }))).toEqual(['Chart', 'Color', 'Lock', 'More actions'])
      expect(button(picked({ kind: 'group', index: 1 }), 'Color').opens).toBe('group-color')
      for (const kind of ['heatmap', 'xy', 'line', 'slope'] as const) expect(labels(picked({ kind: 'group', index: 0 }, { kind }))).toEqual(['Chart', 'Lock', 'More actions'])
      const base = { ...chart, colors: ['#111111', '#222222', '#333333'], groups: Array.from({ length: 6 }, (_, i) => ({ name: `G${i}`, values: [1] })) }
      // Group 4 draws with colors[1] (the list cycles); the groups after the end keep what they showed.
      const after = withGroupColor(base, 4, '#abcdef')
      expect(after).toEqual(['#111111', '#222222', '#333333', '#111111', '#abcdef'])
      expect([0, 1, 2, 3, 4, 5].map((i) => groupColor({ ...base, colors: after }, i)).slice(0, 5)).toEqual(['#111111', '#222222', '#333333', '#111111', '#abcdef'])
      expect(withGroupColor(base, 1, '#abcdef')).toEqual(['#111111', '#abcdef', '#333333'])
    })
  })

  it('adds rows and columns at the end of a table, or next to the picked cells', () => {
    const run = commands()
    const whole = bar({ kind: 'table', table: { picked: false } as SelectionInfo['table'] }, run)
    expect(labels(whole)).toEqual(['Add row', 'Add column', 'Lock', 'More actions'])
    button(whole, 'Add column').click()
    expect(run.tableCommand).toHaveBeenCalledWith('col-right')
    // Picked cells: Row and Column open what can happen next to them.
    const cells = bar({ kind: 'table', table: { picked: true } as SelectionInfo['table'] }, run)
    expect(labels(cells)).toEqual(['Row', 'Column', 'Lock', 'More actions'])
    expect(button(cells, 'Row').opens).toBe('row')
    expect(button(cells, 'Column').opens).toBe('column')
  })

  it('gives one icon a Frame button that opens the frame styles, pressed while it has a frame', () => {
    const plain = bar({ kind: 'icon', frame: null })
    expect(labels(plain)).toEqual(['Frame', 'Lock', 'More actions'])
    expect(button(plain, 'Frame').opens).toBe('frame')
    expect(button(plain, 'Frame').pressed).toBe(false)
    const framed = bar({ kind: 'icon', frame: { style: 'tile', shape: 'rounded', fill: '#eee', outline: null, padding: 12, corners: 12, caption: 'inside', header: false, captionText: 'IgG', captionStyle: DEFAULT_TEXT_STYLE } })
    expect(button(framed, 'Frame').pressed).toBe(true)
    // A framed icon also gets Style, for the frame's color presets.
    expect(labels(framed)).toEqual(['Frame', 'Style', 'Lock', 'More actions'])
    expect(button(framed, 'Style').opens).toBe('frame-style')
  })

  it('styles just the highlighted characters while typing, and switches a subscript off again', () => {
    const run = commands()
    const groups = bar({ kind: 'text', text: { ...DEFAULT_TEXT_STYLE, script: 'sub' }, textRange: true }, run)
    expect(labels(groups)).toEqual(['Bold', 'Italic', 'Subscript', 'Superscript', 'Underline', 'Strikethrough', 'Color'])
    const subscript = button(groups, 'Subscript')
    expect(subscript.pressed).toBe(true)
    subscript.click()
    expect(run.changeText).toHaveBeenCalledWith({ script: 'none' })
  })
})

describe('right-click menu', () => {
  it('shows only Paste and Select all on empty page', () => {
    const sections = menuSections(null, commands(), false)
    expect(sections.flatMap((section) => section.actions.map((action) => action.label))).toEqual(['Paste', 'Select all'])
    expect(item(sections, 'Paste')?.disabled).toBe(true)
  })

  it('offers what fits the selection, without the align and lock the bars already have', () => {
    const one = menuSections(selection(), commands(), true)
    expect(item(one, 'Group')).toBeUndefined()
    expect(item(one, 'Ungroup')).toBeUndefined()
    expect(item(one, 'Paste')?.disabled).toBe(false)
    expect(item(one, 'Lock')).toBeUndefined()
    expect(item(one, 'Align left')).toBeUndefined()
    expect(item(menuSections(selection({ kind: 'multiple', count: 2 }), commands(), true), 'Group')).toBeDefined()
    expect(item(menuSections(selection({ kind: 'group', hasGroup: true }), commands(), true), 'Ungroup')).toBeDefined()
  })

  it('grays out a table’s row and column items until a cell is picked', () => {
    const rowsAndColumns = ['Add row above', 'Add row below', 'Add column left', 'Add column right', 'Delete row', 'Delete column']
    const menu = (picked: boolean) => menuSections(selection({ kind: 'table', table: { picked } as SelectionInfo['table'] }), commands(), true)
    for (const label of rowsAndColumns) expect(item(menu(false), label)?.disabled).toBe(true)
    for (const label of rowsAndColumns) expect(item(menu(true), label)?.disabled).toBeFalsy()
  })

  it('offers Edit cell once a cell is picked (BIO-203)', () => {
    const run = commands()
    const menu = (picked: boolean) => menuSections(selection({ kind: 'table', table: { picked } as SelectionInfo['table'] }), run, true)
    expect(item(menu(false), 'Edit cell')?.disabled).toBe(true)
    item(menu(true), 'Edit cell')?.onClick?.()
    expect(run.editCell).toHaveBeenCalled()
  })

  it('moves one layer at a time from the Arrange submenu', () => {
    const run = commands()
    const sections = menuSections(selection(), run, false)
    expect(item(sections, 'Arrange')?.submenu?.map((action) => action.label)).toEqual(['Bring to front', 'Bring forward', 'Send backward', 'Send to back'])
    item(sections, 'Bring forward')?.onClick?.()
    expect(run.arrange).toHaveBeenCalledWith('forward')
  })
})

describe('top bar align buttons', () => {
  it('come in the set order, and distribute only works for three or more', () => {
    const one = alignBarActions(selection(), commands())
    expect(one.map((action) => action.label)).toEqual([
      'Align left to page',
      'Align center to page',
      'Align right to page',
      'Align top to page',
      'Align middle to page',
      'Align bottom to page',
      'Distribute horizontally',
      'Distribute vertically',
    ])
    expect(one.find((action) => action.label === 'Distribute horizontally')?.disabled).toBe(true)
    expect(alignBarActions(selection({ kind: 'multiple', count: 3 }), commands()).every((action) => !action.disabled)).toBe(true)
  })

  it('are grayed out, saying why, when only steps of a block are selected (BIO-201)', () => {
    const buttons = alignBarActions(selection({ kind: 'multiple', count: 3, blockSteps: 3 }), commands())
    expect(buttons.every((action) => action.disabled && action.disabledReason === 'Steps of a block stay in place. Detach the block to arrange them.')).toBe(true)
    // With something loose alongside them, that can still be aligned.
    expect(alignBarActions(selection({ kind: 'multiple', count: 3, blockSteps: 2 }), commands())[0]?.disabled).toBeFalsy()
  })

  it('run the editor command', () => {
    const run = commands()
    alignBarActions(selection({ count: 3, kind: 'multiple' }), run).at(-1)?.onClick?.()
    expect(run.distribute).toHaveBeenCalledWith('vertical')
  })
})
