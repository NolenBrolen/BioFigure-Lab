import { tFor } from '@biofigure-lab/i18n'
import { Group, Path, Point, Rect, classRegistry, type FabricObject, type GroupProps } from 'fabric'

import { wash } from './panel-block'

export type SpaceHolds = 'chart' | 'image' | 'icon'

export class ContentSpace extends Group {
  static type = 'ContentSpace'
  declare spaceWidth?: number
  declare spaceHeight?: number
  declare holds?: SpaceHolds

  constructor(objects?: FabricObject[], options?: Partial<GroupProps>) {
    super(objects, options)
    this.lockRotation = true
    this.setControlVisible('mtr', false)
  }
}
classRegistry.setClass(ContentSpace)

export const CONTENT_SPACE_PROPERTIES = ['spaceWidth', 'spaceHeight', 'holds'] as const

const GRAY = '#71717a'
const DASH = [3, 3]
const RADIUS = 6
export const SMALLEST_SPACE = 40

export const isContentSpace = (object: FabricObject | undefined): object is ContentSpace => object instanceof ContentSpace

export function contentSize(space: ContentSpace): { width: number; height: number } {
  return { width: space.spaceWidth ?? 160, height: space.spaceHeight ?? 120 }
}

const NAMES = { chart: 'names.emptyChartSpace', image: 'names.emptyImageSpace', icon: 'names.emptyIconSpace' } as const satisfies Record<SpaceHolds, string>
export const contentSpaceName = (space: ContentSpace): string => tFor('canvas')(NAMES[space.holds ?? 'chart'])

function spaceParts(size: { width: number; height: number }): FabricObject[] {
  const { width, height } = size
  const back = wash(GRAY, 0.05)
  const box = new Rect({ left: 0, top: 0, width, height, rx: RADIUS, ry: RADIUS, fill: back, stroke: wash(GRAY, 0.4), strokeWidth: 1, strokeDashArray: DASH, originX: 'left', originY: 'top' })
  const s = Math.min(34, Math.max(14, Math.min(width, height) * 0.3))
  const x = width / 2 - s / 2
  const y = height / 2 - s / 2
  const faint = wash(GRAY, 0.4)
  const axis = new Path(`M ${x} ${y} V ${y + s} H ${x + s}`, { stroke: faint, strokeWidth: 1.25, strokeLineCap: 'round', strokeLineJoin: 'round', fill: '' })
  const bars = [0.45, 0.8, 0.6].map(
    (v, i) => new Rect({ left: x + s * (0.14 + i * 0.29), top: y + s * (1 - v), width: s * 0.18, height: s * v - 1.5, rx: 1, ry: 1, fill: wash(GRAY, 0.22), originX: 'left', originY: 'top' }),
  )
  const badge = { x: x + s + 2, y: y + s - 2, radius: Math.max(4, s * 0.15) }
  const round = (radius: number, fill: string) => new Rect({ left: badge.x, top: badge.y, width: radius * 2, height: radius * 2, rx: radius, ry: radius, fill, originX: 'center', originY: 'center' })
  const cutout = round(badge.radius + 1.5, back)
  const dot = round(badge.radius, wash(GRAY, 0.45))
  const arm = badge.radius * 0.5
  const plus = new Path(`M ${badge.x - arm} ${badge.y} H ${badge.x + arm} M ${badge.x} ${badge.y - arm} V ${badge.y + arm}`, { stroke: '#ffffff', strokeWidth: 1.25, strokeLineCap: 'round', fill: '' })
  return [box, axis, ...bars, cutout, dot, plus]
}

export function contentBox(space: ContentSpace): { x: number; y: number; width: number; height: number } {
  const size = contentSize(space)
  const center = space.getCenterPoint()
  return { x: center.x - (size.width * space.scaleX) / 2, y: center.y - (size.height * space.scaleY) / 2, width: size.width * space.scaleX, height: size.height * space.scaleY }
}

function refill(space: ContentSpace, middle: Point): void {
  space.set({ scaleX: 1, scaleY: 1, angle: 0 })
  space.removeAll()
  space.add(...spaceParts(contentSize(space)))
  space.setPositionByOrigin(middle, 'center', 'center')
  space.setCoords()
}

export function buildContentSpace(corner: { x: number; y: number }, size: { width: number; height: number }, holds: SpaceHolds = 'chart'): ContentSpace {
  const width = Math.max(SMALLEST_SPACE, size.width)
  const height = Math.max(SMALLEST_SPACE, size.height)
  const space = new ContentSpace(spaceParts({ width, height }))
  Object.assign(space, { spaceWidth: width, spaceHeight: height, holds, name: NAMES[holds] })
  space.setPositionByOrigin(new Point(corner.x + width / 2, corner.y + height / 2), 'center', 'center')
  space.setCoords()
  return space
}

export function bakeContentScale(space: ContentSpace, originX: 'left' | 'center' | 'right' = 'center', originY: 'top' | 'center' | 'bottom' = 'center'): void {
  const { scaleX: sx, scaleY: sy } = space
  if (sx === 1 && sy === 1) return
  const size = contentSize(space)
  const pinned = space.getPointByOrigin(originX, originY)
  space.spaceWidth = Math.max(SMALLEST_SPACE, space.width * Math.abs(sx) - (space.width - size.width))
  space.spaceHeight = Math.max(SMALLEST_SPACE, space.height * Math.abs(sy) - (space.height - size.height))
  refill(space, space.getCenterPoint())
  space.setPositionByOrigin(pinned, originX, originY)
  space.setCoords()
}

export function sizeContentInSelection(space: ContentSpace, size: { width: number; height: number }, stretch: { x: number; y: number }): void {
  const middle = space.getRelativeCenterPoint()
  const parent = space.group
  space.group = undefined
  space.spaceWidth = Math.max(SMALLEST_SPACE, size.width)
  space.spaceHeight = Math.max(SMALLEST_SPACE, size.height)
  space.set({ angle: 0, scaleX: 1, scaleY: 1 })
  space.removeAll()
  space.add(...spaceParts(contentSize(space)))
  space.set({ scaleX: 1 / stretch.x, scaleY: 1 / stretch.y })
  space.group = parent
  space.setPositionByOrigin(middle, 'center', 'center')
  space.setCoords()
}

export function setContentBox(space: ContentSpace, box: { x: number; y: number; width: number; height: number }): void {
  space.spaceWidth = Math.max(SMALLEST_SPACE, box.width)
  space.spaceHeight = Math.max(SMALLEST_SPACE, box.height)
  refill(space, new Point(box.x + space.spaceWidth / 2, box.y + space.spaceHeight / 2))
}
