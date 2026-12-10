import { type RefObject, useLayoutEffect, useState } from 'react'

const KEYBOARD_MOVE_MS = 700
const KEYBOARD_GIVE_UP_MS = 2000

/**
 * Pins `layer` to the visual viewport: its top and height follow the visible part of the page, so whatever the
 * keyboard covers (and however the browser pans the page to show the focused box) the sheet's bottom edge sits right
 * on the keyboard. Returns whether the keyboard is up. Without a visual viewport (tests) the layer keeps `inset-0`.
 */
export function useVisualViewportLayer(layer: RefObject<HTMLDivElement | null>) {
  const [keyboardUp, setKeyboardUp] = useState(false)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    const el = layer.current
    if (!viewport || !el) return
    let closingUntil = 0
    const place = () => {
      // Held until the viewport says the keyboard is fully gone (or a long while passed), not for a fixed time: iOS
      // reports the close late, and following its half-way or stale numbers made the sheet flicker, or jump back up
      // and down again (owner, 2026-11-28)
      const settled = window.innerHeight - viewport.height < 2 && viewport.offsetTop < 2
      if (closingUntil && (settled || performance.now() > closingUntil)) closingUntil = 0
      const closing = closingUntil > 0
      el.style.top = closing ? '0px' : `${viewport.offsetTop}px`
      el.style.height = closing ? `${window.innerHeight}px` : `${viewport.height}px`
      el.style.bottom = 'auto'
      setKeyboardUp(!closing && window.innerHeight - viewport.height > 80)
    }
    // Some browsers report the viewport only once the keyboard has finished moving, others step by step: follow it
    // every frame while the keyboard may be moving, so the sheet moves with it either way
    let frame = 0
    let until = 0
    const follow = () => {
      place()
      if (performance.now() < until) frame = requestAnimationFrame(follow)
    }
    const isTextBox = (node: EventTarget | null) => node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement
    const track = (event: FocusEvent) => {
      until = performance.now() + KEYBOARD_MOVE_MS
      if (event.type === 'focusout' && isTextBox(event.target) && !isTextBox(event.relatedTarget)) closingUntil = performance.now() + KEYBOARD_GIVE_UP_MS
      else if (event.type === 'focusin' && isTextBox(event.target)) closingUntil = 0
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(follow)
    }
    place()
    viewport.addEventListener('resize', place)
    viewport.addEventListener('scroll', place)
    document.addEventListener('focusin', track)
    document.addEventListener('focusout', track)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', place)
      viewport.removeEventListener('scroll', place)
      document.removeEventListener('focusin', track)
      document.removeEventListener('focusout', track)
    }
  }, [layer])
  return keyboardUp
}
