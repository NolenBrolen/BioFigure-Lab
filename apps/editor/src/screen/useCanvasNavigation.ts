import { useEffect, type RefObject } from 'react'

import type { FigureCanvas } from '../editor/FigureCanvas'
import { scrollToKeepPoint, wheelZoom } from './view-zoom'

const STYLE_ID = 'canvas-pan-cursor'
export const TEXT_FIELDS = 'input, textarea, select, [contenteditable="true"], [data-fabric="textarea"], [role="dialog"], [role="menu"], [role="listbox"], [role="slider"], dialog'

export function zoomKeeping(figure: FigureCanvas, space: HTMLElement, host: HTMLElement, zoom: number, at: { x: number; y: number }): void {
  const before = figure.zoom
  if (Math.abs(zoom - before) < 1e-6) return
  const pageBefore = host.getBoundingClientRect()
  figure.setZoom(zoom)
  const pageAfter = host.getBoundingClientRect()
  const move = scrollToKeepPoint({ left: at.x, top: at.y }, pageBefore, pageAfter, before, zoom)
  space.scrollLeft += move.x
  space.scrollTop += move.y
}

export function useCanvasNavigation(viewport: RefObject<HTMLElement | null>, canvasHost: RefObject<HTMLElement | null>, figure: FigureCanvas | null) {
  useEffect(() => {
    const space = viewport.current
    if (!space || !figure) return

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = '[data-panning="ready"], [data-panning="ready"] canvas { cursor: grab !important } [data-panning="active"], [data-panning="active"] canvas { cursor: grabbing !important }'
      document.head.append(style)
    }

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const host = canvasHost.current
      if (host) zoomKeeping(figure, space, host, wheelZoom(figure.zoom, event.deltaY, event.deltaMode), { x: event.clientX, y: event.clientY })
    }

    let spaceHeld = false
    let panning: { x: number; y: number } | undefined
    const mark = () => {
      if (panning) space.dataset.panning = 'active'
      else if (spaceHeld) space.dataset.panning = 'ready'
      else delete space.dataset.panning
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') return
      const target = event.target as HTMLElement | null
      if (target?.closest(TEXT_FIELDS) || figure.editingOnCanvas()) return
      event.preventDefault()
      if (event.ctrlKey || event.metaKey || event.altKey) return
      spaceHeld = true
      mark()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.key !== ' ') return
      if (spaceHeld) event.preventDefault()
      spaceHeld = false
      mark()
    }
    const onBlur = () => {
      spaceHeld = false
      panning = undefined
      mark()
    }
    const onMouseDown = (event: MouseEvent) => {
      const middle = event.button === 1
      if (!middle && !(spaceHeld && event.button === 0)) return
      event.preventDefault()
      event.stopPropagation()
      panning = { x: event.clientX, y: event.clientY }
      mark()
    }
    const onMouseMove = (event: MouseEvent) => {
      if (!panning) return
      space.scrollLeft -= event.clientX - panning.x
      space.scrollTop -= event.clientY - panning.y
      panning = { x: event.clientX, y: event.clientY }
    }
    const onMouseUp = () => {
      if (!panning) return
      panning = undefined
      mark()
    }
    space.addEventListener('wheel', onWheel, { passive: false })
    space.addEventListener('mousedown', onMouseDown, { capture: true })
    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    return () => {
      space.removeEventListener('wheel', onWheel)
      space.removeEventListener('mousedown', onMouseDown, { capture: true })
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      delete space.dataset.panning
    }
  }, [viewport, canvasHost, figure])
}
