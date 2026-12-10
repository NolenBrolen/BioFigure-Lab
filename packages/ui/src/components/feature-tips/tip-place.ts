export type Rect = { left: number; top: number; right: number; bottom: number }
export type Size = { width: number; height: number }
export type TipSide = 'right' | 'left' | 'below' | 'above'
export type TipPlacement = { side: TipSide; left: number; top: number; arrow: number }
export type DotSpot = { side: 'right' | 'left'; x: number; y: number }
export type PointerRange = { across: [number, number]; along: [number, number] }

export const TIP_GAP = 12
export const EDGE = 8
const ARROW_FROM_TOP = 17
const STEP = 4
const SAFE = 2
const TARGET_MARGIN = 6
const DEFAULT_POINTER: PointerRange = { across: [12, -12], along: [12, -12] }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, Math.max(min, max)))

export function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  return width > 0 && height > 0 ? width * height : 0
}

function offscreen(box: Rect, viewport: Size): number {
  const inside = overlap(box, { left: SAFE, top: SAFE, right: viewport.width - SAFE, bottom: viewport.height - SAFE })
  return (box.right - box.left) * (box.bottom - box.top) - inside
}

export function dotSpot(target: Rect, tipWidth: number, viewport: Size, outside = false): DotSpot {
  const fitsRight = target.right + TIP_GAP + tipWidth + EDGE <= viewport.width
  const fitsLeft = target.left - TIP_GAP - tipWidth >= EDGE
  const side = fitsRight || !fitsLeft ? 'right' : 'left'
  const inset = outside ? -10 : 5
  return { side, x: side === 'right' ? target.right - inset : target.left + inset, y: target.top + inset }
}

type Candidate = { box: Rect; arrow: number; shift: number }

function range(from: number, to: number): number[] {
  const values: number[] = []
  for (let value = from; value < to; value += STEP) values.push(value)
  values.push(to)
  return values
}

function candidates(side: TipSide, target: Rect, size: Size, viewport: Size, pointer: PointerRange): Candidate[] {
  const across = side === 'right' || side === 'left'
  const length = across ? size.height : size.width
  const [rawStart, rawEnd] = across ? pointer.across : pointer.along
  const start = rawStart < 0 ? length + rawStart : rawStart
  const end = rawEnd < 0 ? length + rawEnd : rawEnd
  const spanStart = (across ? target.top : target.left) + TARGET_MARGIN
  const spanEnd = (across ? target.bottom : target.right) - TARGET_MARGIN
  const wanted = across ? target.top + Math.min((target.bottom - target.top) / 2, ARROW_FROM_TOP) : (target.left + target.right) / 2
  const room = across ? viewport.height : viewport.width
  const lowest = Math.max(EDGE, spanStart - end)
  const highest = Math.min(room - length - EDGE, spanEnd - start)
  const natural = clamp(wanted - start, EDGE, room - length - EDGE)
  const offsets = lowest <= highest ? range(lowest, highest) : [natural]
  const cross = { right: target.right + TIP_GAP, left: target.left - TIP_GAP - size.width, below: target.bottom + TIP_GAP, above: target.top - TIP_GAP - size.height }[side]
  return offsets.map((offset) => {
    const arrowAt = clamp(wanted, Math.max(offset + start, spanStart), Math.min(offset + end, spanEnd))
    const left = across ? cross : offset
    const top = across ? offset : cross
    return { box: { left, top, right: left + size.width, bottom: top + size.height }, arrow: arrowAt - offset, shift: Math.abs(offset - natural) }
  })
}

export function placeTip(target: Rect, size: Size, viewport: Size, avoid: readonly Rect[], prefer: 'right' | 'left', pointer: PointerRange = DEFAULT_POINTER): TipPlacement {
  const order: TipSide[] = [prefer, prefer === 'right' ? 'left' : 'right', 'below', 'above']
  let best: (TipPlacement & { score: number }) | undefined
  order.forEach((side, rank) => {
    for (const { box, arrow, shift } of candidates(side, target, size, viewport, pointer)) {
      if (overlap(box, target) > 0) continue
      const covered = avoid.reduce((sum, control) => sum + overlap(box, control), 0)
      const score = offscreen(box, viewport) * 100 + covered + rank * 10 + shift * 0.2
      if (!best || score < best.score) best = { side, left: box.left, top: box.top, arrow, score }
    }
  })
  if (best) return { side: best.side, left: best.left, top: best.top, arrow: best.arrow }
  return { side: prefer, left: prefer === 'right' ? target.right + TIP_GAP : target.left - TIP_GAP - size.width, top: target.top, arrow: TARGET_MARGIN }
}
