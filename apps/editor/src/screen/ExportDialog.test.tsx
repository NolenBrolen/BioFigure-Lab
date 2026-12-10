/* BIO-158: the Export panel's resolutions and remembered choices. */
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ExportDialog } from './ExportDialog'
import { useExportSettings } from './export-settings'

beforeEach(() => localStorage.clear())

describe('Export', () => {
  it('grays out resolutions too large for the page, and shows the one it will use', async () => {
    const user = userEvent.setup()
    render(<ExportDialog open onOpenChange={vi.fn()} pageMm={{ width: 1000, height: 1000 }} settings={{ format: 'png', dpi: 1200, transparent: false }} onSettingsChange={vi.fn()} onExport={vi.fn()} slideCount={1} allSlides={false} onAllSlidesChange={vi.fn()} />)
    const resolution = screen.getByRole('combobox', { name: 'Resolution' })
    expect(resolution).toHaveTextContent('300 dpi')
    await user.click(resolution)
    expect(screen.getByRole('option', { name: /^300 dpi/ })).not.toHaveAttribute('aria-disabled', 'true')
    for (const dpi of [600, 1200]) {
      const option = screen.getByRole('option', { name: new RegExp(`^${dpi} dpi`) })
      expect(option).toHaveAttribute('aria-disabled', 'true')
      expect(option).toHaveTextContent('too large to export')
    }
  })

  it('remembers the last choices after a reload', () => {
    const first = renderHook(() => useExportSettings())
    expect(first.result.current[0]).toEqual({ format: 'png', dpi: 300, transparent: false })
    act(() => first.result.current[1]({ format: 'svg', dpi: 600, transparent: true }))
    first.unmount()
    expect(renderHook(() => useExportSettings()).result.current[0]).toEqual({ format: 'svg', dpi: 600, transparent: true })
  })
})
