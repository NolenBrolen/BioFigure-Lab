import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { SelectionInfo } from '../editor/FigureCanvas'
import { DEFAULT_CHOICE } from '../editor/shapes'
import { ShapeProperties } from './ShapeProperties'

describe('the long text buttons (BIO-134)', () => {
  it('leave the typing cursor in the text when pressed (bug: typing did nothing afterwards)', () => {
    const onTextFit = vi.fn()
    // The buttons are on the Text tab.
    const shape = { kind: 'shape', shapeKind: 'rectangle', textFit: 'shrink', typingInShape: true, fill: '#ffffff', stroke: '#1f2937', strokeWidth: 1, opacity: 1 } as unknown as SelectionInfo
    render(
      <TooltipProvider>
        <ShapeProperties shape={shape} next={DEFAULT_CHOICE} onStyle={vi.fn()} onTextFit={onTextFit} onTextSide={vi.fn()} onTextColor={vi.fn()} onBracketStyle={vi.fn()} onShapeKind={vi.fn()} onCornerRadius={vi.fn()} />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole('tab', { name: 'Text' }))
    const grow = screen.getByRole('button', { name: 'Grow' })
    // A prevented mouse-down is what keeps the focus where it was.
    const press = createEvent.mouseDown(grow)
    fireEvent(grow, press)
    expect(press.defaultPrevented).toBe(true)
    fireEvent.click(grow)
    expect(onTextFit).toHaveBeenCalledWith('grow')
  })
})

describe("a pie's text side (BIO-134)", () => {
  it('can be picked with the shape settings and with the text settings', () => {
    const onTextSide = vi.fn()
    const shape = { kind: 'shape', shapeKind: 'pie', textSide: 'right', fill: '#ffffff', stroke: '#1f2937', strokeWidth: 1, opacity: 1 } as unknown as SelectionInfo
    render(
      <TooltipProvider>
        <ShapeProperties shape={shape} next={DEFAULT_CHOICE} onStyle={vi.fn()} onTextFit={vi.fn()} onTextSide={onTextSide} onTextColor={vi.fn()} onBracketStyle={vi.fn()} onShapeKind={vi.fn()} onCornerRadius={vi.fn()} />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Above' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Below' }))
    expect(onTextSide.mock.calls).toEqual([['top'], ['bottom']])
  })
})
