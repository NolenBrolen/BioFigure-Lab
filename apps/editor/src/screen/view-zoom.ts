import { MAX_ZOOM, MIN_ZOOM } from '../editor/units'

const MAX_DELTA = 15
const PER_UNIT = 0.01
/** Firefox reports wheel steps in lines, not pixels. */
const PIXELS_PER_LINE = 16

export function wheelZoom(zoom: number, deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * PIXELS_PER_LINE : deltaY
  const clamped = Math.max(-MAX_DELTA, Math.min(MAX_DELTA, pixels))
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * Math.exp(-clamped * PER_UNIT)))
}

type Corner = { left: number; top: number }

export function scrollToKeepPoint(pointer: Corner, pageBefore: Corner, pageAfter: Corner, before: number, after: number): { x: number; y: number } {
  const ratio = after / before
  return { x: pageAfter.left + (pointer.left - pageBefore.left) * ratio - pointer.left, y: pageAfter.top + (pointer.top - pageBefore.top) * ratio - pointer.top }
}
