// A history preview turns the drawing tool off, so none is still on after the version is put back (BIO-200).
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { usePreviewLock } from './usePreviewLock'

describe('usePreviewLock', () => {
  it('goes back to Select with nothing selected when a preview opens, and picks no tool up again after it', () => {
    const figure = { setTool: vi.fn(), clearSelection: vi.fn() }
    const { rerender } = renderHook(({ previewing }) => usePreviewLock(figure, previewing), { initialProps: { previewing: false } })
    expect(figure.setTool).not.toHaveBeenCalled()
    rerender({ previewing: true })
    expect(figure.clearSelection).toHaveBeenCalled()
    rerender({ previewing: false })
    expect(figure.setTool.mock.calls).toEqual([['select']])
  })
})
