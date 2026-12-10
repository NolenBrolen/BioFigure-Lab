import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { FigureCanvas } from '../editor/FigureCanvas'
import { NumberField } from './fields'
import { removeStepWithUndo, setLigandWithUndo } from './sequence-actions'

type Toasts = Parameters<typeof removeStepWithUndo>[0]

describe('block properties (BIO-162)', () => {
  it('the Undo toast names the step removed, and Ligand None says so too', () => {
    const add = vi.fn(() => 'toast')
    const toasts = { add, close: vi.fn() } as unknown as Toasts
    const figure = { removeStep: () => true, setLigand: () => true } as unknown as FigureCanvas
    removeStepWithUndo(toasts, figure, 3, 'Step 2')
    expect(add).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Step 2 removed' }))
    setLigandWithUndo(toasts, figure, false)
    expect(add).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Ligand removed' }))
    setLigandWithUndo(toasts, figure, true)
    expect(add).toHaveBeenCalledTimes(2)
  })

  it('a number field goes back to the value in use when what was typed changes nothing', () => {
    const onCommit = vi.fn()
    render(<NumberField label="Length" value={0.4} min={0.001} max={100} format={String} onCommit={onCommit} />)
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Length' })
    fireEvent.change(field, { target: { value: '-5' } })
    fireEvent.blur(field)
    expect(onCommit).toHaveBeenCalledWith(0.001)
    expect(field.value).toBe('0.4')
  })
})
