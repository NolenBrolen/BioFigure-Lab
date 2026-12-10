import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ExpandedControls } from '../../lib/expanded-controls'
import { setup } from '../../test/render'
import { ChartDataEditor, type ChartDataEditorProps, type DataLine } from './ChartDataEditor'

const line = (): DataLine => ({
  barsTitle: 'Fold change',
  title: 'Viability',
  values: [[96, 94], [80, 84]],
  onValue: vi.fn(),
  onPaste: vi.fn(),
  onAddRow: vi.fn(),
})

const props = (patch: Partial<ChartDataEditorProps> = {}): ChartDataEditorProps => ({
  groups: [
    { name: 'Control', values: [1, 1.2] },
    { name: 'Drug A', values: [2.1, 2.5] },
  ],
  colors: ['#0072B2', '#E69F00'],
  view: 'table',
  onViewChange: vi.fn(),
  onValue: vi.fn(),
  onRename: vi.fn(),
  onPaste: vi.fn(),
  onAddGroup: vi.fn(),
  onRemoveGroup: vi.fn(),
  onMoveGroup: vi.fn(),
  onAddRow: vi.fn(),
  ...patch,
})

describe('ChartDataEditor for bar + line charts', () => {
  it('shows the line’s values in their own table, where typing changes the line and not the bars', async () => {
    const data = line()
    const onValue = vi.fn()
    const { user } = setup(<ChartDataEditor {...props({ line: data, onValue })} />)
    expect(screen.getByRole('table', { name: 'Line values' })).toBeInTheDocument()
    const cell = screen.getByRole('textbox', { name: 'Line, Drug A, row 2' })
    expect(cell).toHaveValue('84')
    await user.clear(cell)
    await user.type(cell, '70')
    expect(data.onValue).toHaveBeenLastCalledWith(1, 1, '70')
    expect(onValue).not.toHaveBeenCalled()
  })

  it('switches a phone’s group columns between the bars’ and the line’s values', async () => {
    const data = line()
    const { user } = setup(
      <ExpandedControls.Provider value>
        <ChartDataEditor {...props({ line: data, view: 'groups' })} />
      </ExpandedControls.Provider>,
    )
    expect(screen.getByRole('textbox', { name: 'Control, value 1' })).toHaveValue('1')
    await user.click(screen.getByRole('tab', { name: 'Line' }))
    expect(screen.getByRole('textbox', { name: 'Control, value 1' })).toHaveValue('96')
    await user.click(screen.getByRole('button', { name: 'Row' }))
    expect(data.onAddRow).toHaveBeenCalledOnce()
  })
})

describe('ChartDataEditor with two name columns (Sankey diagrams)', () => {
  it('shows a second names column after the row names, and typing in it renames that row’s second name', async () => {
    const onRename = vi.fn()
    const onRenameRow = vi.fn()
    const { user } = setup(<ChartDataEditor {...props({ groups: [{ name: 'Amount', values: [5, 4] }], rowNames: ['A', 'B'], onRenameRow, rowNamesTitle: 'From', secondNames: { title: 'To', names: ['B', 'C'], onRename } })} />)
    expect(screen.getByRole('columnheader', { name: 'From' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'To' })).toBeInTheDocument()
    const cell = screen.getByRole('textbox', { name: 'To 2' })
    expect(cell).toHaveValue('C')
    await user.clear(cell)
    await user.type(cell, 'D')
    await user.tab()
    expect(onRename).toHaveBeenLastCalledWith(1, 'D')
    expect(onRenameRow).not.toHaveBeenCalled()
  })
})

describe('number cells (BIO-274)', () => {
  it('turns letters down with a short hint, but lets numbers, a decimal comma, a minus, a power of ten and a pasted number in', async () => {
    const onValue = vi.fn()
    const { user } = setup(<ChartDataEditor {...props({ onValue })} />)
    const cell = screen.getByRole('textbox', { name: 'Control, row 1' })
    await user.clear(cell)
    onValue.mockClear()
    await user.type(cell, 'abc')
    expect(cell).toHaveValue('')
    expect(onValue).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Numbers only')
    await user.type(cell, '-1,5e-3')
    expect(cell).toHaveValue('-1,5e-3')
    expect(onValue).toHaveBeenLastCalledWith(0, 0, '-1,5e-3')
    await user.clear(cell)
    await user.click(cell)
    await user.paste('2.75')
    expect(cell).toHaveValue('2.75')
  })

  it('leaves name cells free text', async () => {
    const onRename = vi.fn()
    const { user } = setup(<ChartDataEditor {...props({ onRename })} />)
    const name = screen.getByRole('textbox', { name: 'Group 1 name' })
    await user.clear(name)
    await user.type(name, 'WT 24h')
    expect(onRename).toHaveBeenLastCalledWith(0, 'WT 24h')
  })
})

describe('table-only data (Sankey diagrams, BIO-274)', () => {
  it('has no Table / Groups switch and no + Group button, on desktop or on a phone', () => {
    const { unmount } = setup(<ChartDataEditor {...props({ tableOnly: true })} />)
    expect(screen.queryByRole('tab', { name: 'Groups' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add group' })).not.toBeInTheDocument()
    unmount()
    setup(
      <ExpandedControls.Provider value>
        <ChartDataEditor {...props({ tableOnly: true })} />
      </ExpandedControls.Provider>,
    )
    expect(screen.queryByRole('tab', { name: 'Groups' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Group/ })).not.toBeInTheDocument()
  })
})
