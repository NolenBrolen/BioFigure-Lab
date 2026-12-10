import { arrowStrokes, type ArrowDrawing } from '@biofigure-lab/ui/lib/arrow-geometry'

import type { XY } from './geometry'
import { mmToPx } from './units'

export type Frame = { matrix: readonly number[]; width: number; height: number; round: boolean }

export type Side = 'top' | 'right' | 'bottom' | 'left'

export type ConnectorEnd = { point: XY; attach?: string; side?: Side }

export const ATTACH_GAP = 3

export const ANCHOR_GAP = mmToPx(2)

const apply = (m: readonly number[], p: XY): XY => {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = m
  return { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f }
}

function invert(m: readonly number[]): number[] {
  const [a, b, c, d, e, f] = m as [number, number, number, number, number, number]
  const det = a * d - b * c
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]
}

export const frameCenter = (frame: Frame): XY => apply(frame.matrix, { x: 0, y: 0 })

export function edgePoint(frame: Frame, toward: XY, gap = ATTACH_GAP): XY {
  const local = apply(invert(frame.matrix), toward)
  const hw = frame.width / 2
  const hh = frame.height / 2
  if (Math.hypot(local.x, local.y) < 1e-9) return frameCenter(frame)
  const k = frame.round
    ? 1 / Math.hypot(local.x / hw, local.y / hh)
    : Math.min(local.x === 0 ? Infinity : hw / Math.abs(local.x), local.y === 0 ? Infinity : hh / Math.abs(local.y))
  if (k >= 1) return frameCenter(frame)
  const edge = apply(frame.matrix, { x: local.x * k, y: local.y * k })
  const away = Math.hypot(toward.x - edge.x, toward.y - edge.y)
  return away === 0 ? edge : { x: edge.x + ((toward.x - edge.x) / away) * gap, y: edge.y + ((toward.y - edge.y) / away) * gap }
}

const SIDE_SPOTS = (frame: Frame): Record<Side, { at: XY; out: XY }> => ({
  top: { at: { x: 0, y: -frame.height / 2 }, out: { x: 0, y: -1 } },
  right: { at: { x: frame.width / 2, y: 0 }, out: { x: 1, y: 0 } },
  bottom: { at: { x: 0, y: frame.height / 2 }, out: { x: 0, y: 1 } },
  left: { at: { x: -frame.width / 2, y: 0 }, out: { x: -1, y: 0 } },
})

export function sideNormal(frame: Frame, side: Side): XY {
  const { at, out } = SIDE_SPOTS(frame)[side]
  const start = apply(frame.matrix, at)
  const next = apply(frame.matrix, { x: at.x + out.x, y: at.y + out.y })
  const length = Math.hypot(next.x - start.x, next.y - start.y)
  return length === 0 ? out : { x: (next.x - start.x) / length, y: (next.y - start.y) / length }
}

export function sidePoint(frame: Frame, side: Side, gap = ANCHOR_GAP): XY {
  const start = apply(frame.matrix, SIDE_SPOTS(frame)[side].at)
  const normal = sideNormal(frame, side)
  return { x: start.x + normal.x * gap, y: start.y + normal.y * gap }
}

const FAR = 1e6

export function followEnds(ends: readonly [ConnectorEnd, ConnectorEnd], frameOf: (id: string) => Frame | undefined, down?: XY, sideGap = ANCHOR_GAP): [XY, XY] {
  const frames = ends.map((end) => (end.attach ? frameOf(end.attach) : undefined))
  const aim = ends.map((end, i) => {
    const frame = frames[i]
    if (!frame) return end.point
    const center = frameCenter(frame)
    return down ? { x: center.x + down.x * FAR, y: center.y + down.y * FAR } : center
  })
  return ends.map((end, i) => {
    const frame = frames[i]
    if (!frame) return end.point
    if (end.side) return sidePoint(frame, end.side, sideGap)
    return edgePoint(frame, (down ? aim.at(i) : aim.at(1 - i))!)
  }) as [XY, XY]
}

export function attachTargetAt(point: XY, candidates: readonly { id: string; frame: Frame }[]): string | undefined {
  for (const { id, frame } of candidates.toReversed()) {
    const local = apply(invert(frame.matrix), point)
    const [u, v] = [local.x / (frame.width / 2), local.y / (frame.height / 2)]
    const inside = frame.round ? u * u + v * v <= 1 : Math.abs(u) <= 1 && Math.abs(v) <= 1
    if (inside) return id
  }
  return undefined
}

export function arrowSvg(drawing: ArrowDrawing, paint: { stroke: string; strokeWidth: number; outline?: string | undefined; outlineWidth?: number }): string[] {
  const outline = paint.outline ? (paint.outlineWidth ?? 0) : 0
  return arrowStrokes(drawing, paint.strokeWidth, outline).map((part) => {
    const color = part.role === 'outline' ? paint.outline! : paint.stroke
    const dash = part.dash ? ` stroke-dasharray="${part.dash.join(' ')}"` : ''
    // Mitred corners need the limit the canvas uses (SVG's own is lower, and would cut the half head's tip off).
    const mitre = part.join === 'miter' ? ' stroke-miterlimit="10"' : ''
    if (part.width === 0) return `<path d="${part.d}" fill="${color}" stroke="none" />\n`
    return `<path d="${part.d}" fill="${part.filled ? color : 'none'}" stroke="${color}" stroke-width="${part.width}" stroke-linecap="${part.cap}" stroke-linejoin="${part.join}"${mitre}${dash} />\n`
  })
}

export const STRAIGHT_SNAP_DEG = 4

export function straighten(from: XY, to: XY): { point: XY; line?: 'x' | 'y' | 'diagonal' } {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length === 0) return { point: to }
  const angle = Math.atan2(dy, dx)
  const step = Math.PI / 4
  const nearest = Math.round(angle / step) * step
  if (Math.abs(angle - nearest) > (STRAIGHT_SNAP_DEG * Math.PI) / 180) return { point: to }
  const index = ((Math.round(angle / step) % 8) + 8) % 8
  if (index % 4 === 0) return { point: { x: to.x, y: from.y }, line: 'y' }
  if (index % 4 === 2) return { point: { x: from.x, y: to.y }, line: 'x' }
  const along = dx * Math.cos(nearest) + dy * Math.sin(nearest)
  return { point: { x: from.x + along * Math.cos(nearest), y: from.y + along * Math.sin(nearest) }, line: 'diagonal' }
}
