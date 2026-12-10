import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useLeaveWarning } from './use-leave-warning'

function leave() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('useLeaveWarning', () => {
  it('asks the browser to warn only while something is unsaved, read at the moment of leaving', () => {
    let unsaved = false
    const { unmount } = renderHook(() => useLeaveWarning(() => unsaved))
    expect(leave()).toBe(false)
    unsaved = true
    expect(leave()).toBe(true)
    unmount()
    expect(leave()).toBe(false)
  })
})
