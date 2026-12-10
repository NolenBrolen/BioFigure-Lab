// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { openPanelTab, usePanelTab } from './panel-tab'

describe('panel tab asks', () => {
  afterEach(() => vi.useRealTimers())

  it('reaches a panel that is already shown', () => {
    const onOpen = vi.fn()
    renderHook(() => usePanelTab(onOpen))
    openPanelTab('shape-style')
    expect(onOpen).toHaveBeenCalledWith('shape-style')
  })

  it('reaches a panel that only appears because of the pick, but not one shown long after', () => {
    vi.useFakeTimers()
    openPanelTab('icon-frame')
    const soon = vi.fn()
    renderHook(() => usePanelTab(soon))
    expect(soon).toHaveBeenCalledWith('icon-frame')
    vi.advanceTimersByTime(5000)
    const late = vi.fn()
    renderHook(() => usePanelTab(late))
    expect(late).not.toHaveBeenCalled()
  })
})
