export const FIT_SNAP = 1.1
const GIVE = 0.35

export function rubberBand(raw: number, min: number, max: number): number {
  if (raw < min) return min * Math.pow(raw / min, GIVE)
  if (raw > max) return max * Math.pow(raw / max, GIVE)
  return raw
}

export function settleZoom(shown: number, fit: number, max: number): number {
  if (shown <= fit * FIT_SNAP) return fit
  return Math.min(shown, max)
}

type Corner = { left: number; top: number }

export function placeAt(from: Corner, to: Corner, frame: Corner, scale: number): { x: number; y: number } {
  return { x: from.left - frame.left - (to.left - frame.left) * scale, y: from.top - frame.top - (to.top - frame.top) * scale }
}
