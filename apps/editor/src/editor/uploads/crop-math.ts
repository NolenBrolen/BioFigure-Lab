export type Rect = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }
export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export type Placement = { center: Point; angle: number; scaleX: number; scaleY: number; flipX: boolean; flipY: boolean }

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high))

export const wholePicture = (size: { w: number; h: number }): Rect => ({ x: 0, y: 0, w: size.w, h: size.h })

const middleOf = (rect: Rect): Point => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 })

export function dragHandle(rect: Rect, handle: Handle, delta: Point, bounds: { w: number; h: number }, min: { w: number; h: number }, keepRatio = false): Rect {
  const west = handle.includes('w')
  const east = handle.includes('e')
  const north = handle.includes('n')
  const south = handle.includes('s')
  let [left, right, top, bottom] = [rect.x, rect.x + rect.w, rect.y, rect.y + rect.h]
  if (west) left = clamp(left + delta.x, 0, right - min.w)
  if (east) right = clamp(right + delta.x, left + min.w, bounds.w)
  if (north) top = clamp(top + delta.y, 0, bottom - min.h)
  if (south) bottom = clamp(bottom + delta.y, top + min.h, bounds.h)
  if (keepRatio && (west || east) && (north || south)) {
    const anchor = { x: west ? rect.x + rect.w : rect.x, y: north ? rect.y + rect.h : rect.y }
    const wanted = Math.max((right - left) / rect.w, (bottom - top) / rect.h)
    const room = Math.min((west ? anchor.x : bounds.w - anchor.x) / rect.w, (north ? anchor.y : bounds.h - anchor.y) / rect.h)
    const least = Math.max(min.w / rect.w, min.h / rect.h)
    const scale = Math.min(Math.max(wanted, least), room)
    const [w, h] = [rect.w * scale, rect.h * scale]
    return { x: west ? anchor.x - w : anchor.x, y: north ? anchor.y - h : anchor.y, w, h }
  }
  return { x: left, y: top, w: right - left, h: bottom - top }
}

export function moveRect(rect: Rect, delta: Point, bounds: { w: number; h: number }): Rect {
  return { ...rect, x: clamp(rect.x + delta.x, 0, bounds.w - rect.w), y: clamp(rect.y + delta.y, 0, bounds.h - rect.h) }
}

export function handleAt(point: Point, rect: Rect, tol: Point): Handle | 'move' | undefined {
  const [left, right, top, bottom] = [rect.x, rect.x + rect.w, rect.y, rect.y + rect.h]
  const near = (value: number, target: number, within: number) => Math.abs(value - target) <= within
  const horizontal = near(point.x, left, tol.x) ? 'w' : near(point.x, right, tol.x) ? 'e' : ''
  const vertical = near(point.y, top, tol.y) ? 'n' : near(point.y, bottom, tol.y) ? 's' : ''
  if (horizontal && vertical) return `${vertical}${horizontal}` as Handle
  const inX = point.x >= left - tol.x && point.x <= right + tol.x
  const inY = point.y >= top - tol.y && point.y <= bottom + tol.y
  if (vertical && inX) return vertical
  if (horizontal && inY) return horizontal
  if (point.x > left && point.x < right && point.y > top && point.y < bottom) return 'move'
  return undefined
}

export function toPictureDelta(page: Point, placement: Placement): Point {
  const radians = (-placement.angle * Math.PI) / 180
  const x = page.x * Math.cos(radians) - page.y * Math.sin(radians)
  const y = page.x * Math.sin(radians) + page.y * Math.cos(radians)
  return { x: x / (placement.scaleX * (placement.flipX ? -1 : 1)), y: y / (placement.scaleY * (placement.flipY ? -1 : 1)) }
}

export function centerAfterCrop(placement: Placement, from: Rect, to: Rect): Point {
  const [a, b] = [middleOf(from), middleOf(to)]
  const local = { x: (b.x - a.x) * placement.scaleX * (placement.flipX ? -1 : 1), y: (b.y - a.y) * placement.scaleY * (placement.flipY ? -1 : 1) }
  const radians = (placement.angle * Math.PI) / 180
  return {
    x: placement.center.x + local.x * Math.cos(radians) - local.y * Math.sin(radians),
    y: placement.center.y + local.x * Math.sin(radians) + local.y * Math.cos(radians),
  }
}

export function resizeCursor(handle: Handle, angle: number, flipX: boolean, flipY: boolean): 'ew-resize' | 'nwse-resize' | 'ns-resize' | 'nesw-resize' {
  const x = (handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0) * (flipX ? -1 : 1)
  const y = (handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0) * (flipY ? -1 : 1)
  const degrees = (Math.atan2(y, x) * 180) / Math.PI + angle
  const step = ((Math.round((((degrees % 180) + 180) % 180) / 45) % 4) + 4) % 4
  return (['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const)[step] ?? 'ew-resize'
}
