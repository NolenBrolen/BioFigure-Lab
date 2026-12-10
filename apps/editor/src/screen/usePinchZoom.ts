import { useEffect, type RefObject } from 'react'

import type { FigureCanvas } from '../editor/FigureCanvas'
import { MAX_ZOOM } from '../editor/units'
import { placeAt, rubberBand, settleZoom } from './pinch-zoom'

type Point = { x: number; y: number }

const SPRING = 'transform 420ms cubic-bezier(0.25, 1.25, 0.4, 1)'
const SPRING_MS = 420
const AFTER_GESTURE_MS = 500

const forceReflow = (element: HTMLElement) => element.offsetWidth

const menuCancels = new WeakSet<Event>()

const finger = (touches: TouchList, i: number): Point => {
  const one = touches.item(i)
  return { x: one?.clientX ?? 0, y: one?.clientY ?? 0 }
}
const middle = (touches: TouchList): Point => {
  const [a, b] = [finger(touches, 0), finger(touches, 1)]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
const spread = (touches: TouchList) => {
  const [a, b] = [finger(touches, 0), finger(touches, 1)]
  return Math.hypot(a.x - b.x, a.y - b.y)
}

const stretch = (frame: HTMLElement, x: number, y: number, scale: number) => {
  frame.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
}
const unstretch = (frame: HTMLElement) => {
  frame.style.transition = ''
  frame.style.transform = ''
  frame.style.transformOrigin = ''
  frame.style.willChange = ''
}

export function usePinchZoom(
  viewport: RefObject<HTMLElement | null>,
  canvasHost: RefObject<HTMLElement | null>,
  figure: FigureCanvas | null,
  enabled: boolean,
  fitZoom: () => number | undefined,
) {
  useEffect(() => {
    const space = viewport.current
    if (!space || !figure || !enabled) return
    type Pinch = { spread: number; zoom: number; mid: Point; frame: HTMLElement; corner: DOMRect; fit: number; shown: number }
    let start: { resizing: true; spread: number } | ({ resizing: false } & Pinch) | undefined
    let selectedBefore = figure.selectedObjects()
    let springTimer: ReturnType<typeof setTimeout> | undefined
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let gesture = false
    let gestureEnded = Number.NEGATIVE_INFINITY
    const cancelLongPress = () => {
      const cancel = new Event('touchcancel', { bubbles: true })
      menuCancels.add(cancel)
      space.dispatchEvent(cancel)
    }

    const frameOf = () => canvasHost.current?.parentElement ?? undefined
    const endSpring = () => {
      clearTimeout(springTimer)
      const frame = frameOf()
      if (frame) unstretch(frame)
    }

    const onStart = (event: TouchEvent) => {
      const selected = figure.selectedObjects()
      if (event.touches.length === 1) selectedBefore = selected
      if (event.touches.length !== 2) return
      event.stopPropagation()
      cancelLongPress()
      const pinched = event.changedTouches.length >= 2 ? selected : selectedBefore
      if (figure.startPinch(pinched)) {
        start = { resizing: true, spread: spread(event.touches) }
        return
      }
      endSpring()
      const frame = frameOf()
      if (!frame) return
      figure.setZooming(true)
      frame.style.transformOrigin = '0 0'
      frame.style.willChange = 'transform'
      const zoom = figure.zoom
      start = { resizing: false, spread: spread(event.touches), zoom, mid: middle(event.touches), frame, corner: frame.getBoundingClientRect(), fit: fitZoom() ?? zoom, shown: zoom }
    }

    const onMove = (event: TouchEvent) => {
      if (!start || event.touches.length !== 2) return
      event.preventDefault()
      event.stopPropagation()
      if (start.resizing) return figure.pinchTo(spread(event.touches) / start.spread)
      const raw = (start.zoom * spread(event.touches)) / start.spread
      start.shown = rubberBand(raw, Math.min(start.fit, start.zoom), MAX_ZOOM)
      const scale = start.shown / start.zoom
      const now = middle(event.touches)
      const { x, y } = placeAt({ left: now.x, top: now.y }, { left: start.mid.x, top: start.mid.y }, start.corner, scale)
      stretch(start.frame, x, y, scale)
    }

    const settle = ({ frame, fit, shown, zoom }: Pinch) => {
      figure.setZooming(false)
      const host = canvasHost.current
      if (!host) return unstretch(frame)
      const target = settleZoom(shown, fit, MAX_ZOOM)
      const seen = host.getBoundingClientRect()
      unstretch(frame)
      if (Math.abs(target - zoom) > 0.0001) figure.setZoom(target)
      const drawn = host.getBoundingClientRect()
      const view = space.getBoundingClientRect()
      const ratio = target / shown
      const center = { x: view.left + view.width / 2, y: view.top + view.height / 2 }
      space.scrollLeft += drawn.left - (center.x + (seen.left - center.x) * ratio)
      space.scrollTop += drawn.top - (center.y + (seen.top - center.y) * ratio)
      if (reducedMotion?.matches) return
      const placed = host.getBoundingClientRect()
      const scale = seen.width / placed.width
      frame.style.transformOrigin = '0 0'
      const { x, y } = placeAt(seen, placed, frame.getBoundingClientRect(), scale)
      stretch(frame, x, y, scale)
      void forceReflow(frame)
      frame.style.transition = SPRING
      frame.style.transform = ''
      springTimer = setTimeout(() => unstretch(frame), SPRING_MS + 50)
    }

    const onEnd = (event: TouchEvent) => {
      if (menuCancels.has(event) || event.touches.length >= 2 || !start) return
      if (start.resizing) figure.endPinch()
      else settle(start)
      start = undefined
    }

    const onAnyStart = (event: TouchEvent) => {
      if (event.touches.length >= 2) gesture = true
    }
    const onAnyEnd = (event: TouchEvent) => {
      if (!gesture || menuCancels.has(event) || event.touches.length > 0) return
      gesture = false
      gestureEnded = event.timeStamp
    }
    const swallow = (event: Event) => {
      if (!gesture && event.timeStamp - gestureEnded > AFTER_GESTURE_MS) return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('touchstart', onAnyStart, { capture: true, passive: true })
    window.addEventListener('touchend', onAnyEnd, { capture: true, passive: true })
    window.addEventListener('touchcancel', onAnyEnd, { capture: true, passive: true })
    window.addEventListener('click', swallow, { capture: true })
    window.addEventListener('contextmenu', swallow, { capture: true })
    space.addEventListener('touchstart', onStart, { capture: true, passive: true })
    space.addEventListener('touchmove', onMove, { capture: true, passive: false })
    space.addEventListener('touchend', onEnd, { capture: true })
    space.addEventListener('touchcancel', onEnd, { capture: true })
    return () => {
      endSpring()
      window.removeEventListener('touchstart', onAnyStart, { capture: true })
      window.removeEventListener('touchend', onAnyEnd, { capture: true })
      window.removeEventListener('touchcancel', onAnyEnd, { capture: true })
      window.removeEventListener('click', swallow, { capture: true })
      window.removeEventListener('contextmenu', swallow, { capture: true })
      space.removeEventListener('touchstart', onStart, { capture: true })
      space.removeEventListener('touchmove', onMove, { capture: true })
      space.removeEventListener('touchend', onEnd, { capture: true })
      space.removeEventListener('touchcancel', onEnd, { capture: true })
    }
  }, [viewport, canvasHost, figure, enabled, fitZoom])
}
