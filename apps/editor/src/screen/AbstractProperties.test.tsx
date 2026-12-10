// @vitest-environment jsdom
import { ToastProvider } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_ABSTRACT } from '../editor/abstract-block'
import type { SelectionInfo } from '../editor/FigureCanvas'
import { AbstractProperties } from './AbstractProperties'

describe('graphical abstract properties', () => {
  it('draws without React complaining about list keys (BIO-161)', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <ToastProvider>
        <TooltipProvider>
          <AbstractProperties figure={null} abstract={{ abstract: DEFAULT_ABSTRACT } as unknown as SelectionInfo} onBack={() => {}} />
        </TooltipProvider>
      </ToastProvider>,
    )
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})
