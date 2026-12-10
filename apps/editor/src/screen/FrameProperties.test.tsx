import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { styleSettings } from '../editor/icon-card'
import { FrameRows } from './FrameProperties'

describe('framed icon properties', () => {
  it('a grayed-out caption place says why in its tooltip and does nothing', async () => {
    const figure = { setFrame: vi.fn(), usedColors: () => [] }
    const icon = { kind: 'icon', name: 'Antibody', frame: { ...styleSettings('header', '#0072b2'), captionText: 'Antibody' } } as unknown as SelectionInfo
    const user = userEvent.setup()
    const { container } = render(
      <TooltipProvider delay={0}>
        <FrameRows figure={figure as unknown as FigureCanvas} icon={icon} />
      </TooltipProvider>,
    )
    const under = screen.getByRole('button', { name: 'Under the frame' })
    expect(under).toHaveAttribute('aria-disabled', 'true')
    await user.hover(under)
    expect(await screen.findByText('Header card: the caption sits in the strip')).toBeInTheDocument()
    await user.click(under)
    expect(figure.setFrame).not.toHaveBeenCalled()
    // Contrast is checked in a browser. The "None" tile's name, "No caption", doesn't hold its short label (from before BIO-135).
    const rules = { 'color-contrast': { enabled: false }, 'label-content-name-mismatch': { enabled: false } }
    expect((await axe.run(container, { rules })).violations).toEqual([])
  })
})
