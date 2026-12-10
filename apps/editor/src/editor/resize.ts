export type Scalable = { width: number; height: number; scaleX: number; scaleY: number }

export function resizedScale(
  object: Scalable,
  change: { width?: number; height?: number },
  keepProportions: boolean,
): { scaleX: number; scaleY: number } {
  let { scaleX, scaleY } = object
  if (change.width !== undefined && object.width > 0) scaleX = Math.max(change.width, 1) / object.width
  if (change.height !== undefined && object.height > 0) scaleY = Math.max(change.height, 1) / object.height
  if (keepProportions) {
    if (change.width !== undefined && object.width > 0) scaleY = object.scaleY * (scaleX / object.scaleX)
    else if (change.height !== undefined && object.height > 0) scaleX = object.scaleX * (scaleY / object.scaleY)
  }
  return { scaleX, scaleY }
}

export const MAX_SIZE_PAGES = 3
export const maxSide = (page: { width: number; height: number }) => Math.max(page.width, page.height) * MAX_SIZE_PAGES

export function capSize(
  change: { width?: number; height?: number },
  current: { width: number; height: number },
  keepProportions: boolean,
  limit: number,
): { width?: number; height?: number } {
  const cap = (value: number, own: number, other: number) => Math.min(value, keepProportions && own > 0 && other > 0 ? limit * Math.min(1, own / other) : limit)
  return {
    ...(change.width !== undefined && { width: cap(change.width, current.width, current.height) }),
    ...(change.height !== undefined && { height: cap(change.height, current.height, current.width) }),
  }
}
