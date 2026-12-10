import { renderHook, act } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { useKeyboardRoom } from './use-keyboard-room'

function fakeViewport(height: number) {
  const target = new EventTarget() as EventTarget & { height: number; offsetTop: number }
  target.height = height
  target.offsetTop = 0
  Object.defineProperty(window, 'visualViewport', { value: target, configurable: true })
  return target
}

const element = { current: { getBoundingClientRect: () => ({ bottom: 800 }) } as HTMLElement }

afterEach(() => {
  Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true })
})

describe('useKeyboardRoom', () => {
  it('reports how far the keyboard covers the bottom of the element', () => {
    const view = fakeViewport(800)
    const { result } = renderHook(() => useKeyboardRoom(element, true))
    expect(result.current).toBe(0)
    act(() => {
      view.height = 500
      view.dispatchEvent(new Event('resize'))
    })
    expect(result.current).toBe(300)
  })

  it('ignores small differences: those are browser bars coming and going, not a keyboard', () => {
    const view = fakeViewport(800)
    const { result } = renderHook(() => useKeyboardRoom(element, true))
    act(() => {
      view.height = 740
      view.dispatchEvent(new Event('resize'))
    })
    expect(result.current).toBe(0)
  })

  it('is always 0 when not enabled', () => {
    const view = fakeViewport(800)
    const { result } = renderHook(() => useKeyboardRoom(element, false))
    act(() => {
      view.height = 400
      view.dispatchEvent(new Event('resize'))
    })
    expect(result.current).toBe(0)
  })
})
