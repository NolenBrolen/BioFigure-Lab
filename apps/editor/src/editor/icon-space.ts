import { tFor } from '@biofigure-lab/i18n'
import { Circle, Group, Path, Point, Rect, classRegistry, type FabricObject } from 'fabric'

import { wash } from './panel-block'

export class IconSpace extends Group {
  static type = 'IconSpace'
  declare spaceWidth?: number
  declare spaceHeight?: number
  declare spaceColor?: string
  declare spaceRound?: boolean
}
classRegistry.setClass(IconSpace)

export const SPACE_PROPERTIES = ['spaceWidth', 'spaceHeight', 'spaceColor', 'spaceRound'] as const

export const NEW_SPACE_SIZE = 64
const GRAY = '#71717a'
const DASH = [3, 3]
const RADIUS = 8
const SMALLEST = 28

export const isIconSpace = (object: FabricObject | undefined): object is IconSpace => object instanceof IconSpace

export function spaceSize(space: IconSpace): { width: number; height: number } {
  return { width: space.spaceWidth ?? NEW_SPACE_SIZE, height: space.spaceHeight ?? NEW_SPACE_SIZE }
}

function spaceParts(size: { width: number; height: number }, color: string, circle = false): FabricObject[] {
  const { width, height } = size
  const back = wash(color, 0.05)
  const corner = circle ? Math.min(width, height) / 2 : RADIUS
  const box = new Rect({ left: 0, top: 0, width, height, rx: corner, ry: corner, fill: back, stroke: wash(color, 0.32), strokeWidth: 1, strokeDashArray: DASH, originX: 'left', originY: 'top' })
  const r = Math.min(15, Math.max(8, Math.min(width, height) * 0.2))
  const middle = { x: width / 2, y: height / 2 }
  const round = (x: number, y: number, radius: number, fill: string, stroke?: string) =>
    new Circle({ left: x, top: y, radius, fill, stroke, strokeWidth: stroke ? 1 : 0, originX: 'center', originY: 'center' })
  const cell = round(middle.x, middle.y, r, wash(color, 0.12), wash(color, 0.3))
  const nucleus = round(middle.x - r * 0.12, middle.y - r * 0.1, r * 0.58, wash(color, 0.24))
  const badge = { x: middle.x + r * 0.68, y: middle.y + r * 0.68, radius: Math.max(4, r * 0.36) }
  const cutout = round(badge.x, badge.y, badge.radius + 1.5, back)
  const dot = round(badge.x, badge.y, badge.radius, wash(color, 0.42))
  const arm = badge.radius * 0.5
  const plus = new Path(`M ${badge.x - arm} ${badge.y} H ${badge.x + arm} M ${badge.x} ${badge.y - arm} V ${badge.y + arm}`, { stroke: '#ffffff', strokeWidth: 1.25, strokeLineCap: 'round', fill: '' })
  return [box, cell, nucleus, cutout, dot, plus]
}

/** The space's box on the page (spaces are never turned). */
export function spaceBox(space: IconSpace): { x: number; y: number; width: number; height: number } {
  const size = spaceSize(space)
  const box = space.getObjects()[0]
  if (!box) return { x: space.left, y: space.top, width: size.width, height: size.height }
  const center = space.getCenterPoint()
  return { x: center.x - (size.width * space.scaleX) / 2, y: center.y - (size.height * space.scaleY) / 2, width: size.width * space.scaleX, height: size.height * space.scaleY }
}

function refill(space: IconSpace, middle: Point): void {
  space.removeAll()
  space.set({ scaleX: 1, scaleY: 1, angle: 0 })
  space.add(...spaceParts(spaceSize(space), space.spaceColor ?? GRAY, space.spaceRound))
  space.setPositionByOrigin(middle, 'center', 'center')
  space.setCoords()
}

export function buildIconSpace(corner: { x: number; y: number }, size = { width: NEW_SPACE_SIZE, height: NEW_SPACE_SIZE }, color?: string): IconSpace {
  const space = new IconSpace(spaceParts(size, color ?? GRAY), { lockRotation: true })
  Object.assign(space, { spaceWidth: size.width, spaceHeight: size.height, spaceColor: color, name: tFor('canvas')('names.emptyIconSpace') })
  space.setControlVisible('mtr', false)
  space.setPositionByOrigin(new Point(corner.x + size.width / 2, corner.y + size.height / 2), 'center', 'center')
  space.setCoords()
  return space
}

export function roundIconSpace(space: IconSpace, round: boolean): void {
  if ((space.spaceRound ?? false) === round) return
  space.spaceRound = round || undefined
  refill(space, space.getCenterPoint())
}

export function tintIconSpace(space: IconSpace, color: string | undefined): void {
  if (space.spaceColor === color) return
  space.spaceColor = color
  refill(space, space.getCenterPoint())
}

export function bakeSpaceScale(space: IconSpace, originX: 'left' | 'center' | 'right' = 'center', originY: 'top' | 'center' | 'bottom' = 'center', smallest = SMALLEST): void {
  const { scaleX: sx, scaleY: sy } = space
  if (sx === 1 && sy === 1) return
  const size = spaceSize(space)
  const pinned = space.getPointByOrigin(originX, originY)
  space.spaceWidth = Math.max(Math.min(smallest, SMALLEST), space.width * Math.abs(sx) - (space.width - size.width))
  space.spaceHeight = Math.max(Math.min(smallest, SMALLEST), space.height * Math.abs(sy) - (space.height - size.height))
  refill(space, space.getCenterPoint())
  space.setPositionByOrigin(pinned, originX, originY)
  space.setCoords()
}

/**
 * A space inside a selection of several that is being resized: it takes
 * `size` (its size within the selection, already stretched) and undoes the
 * selection's stretch on itself, so its dashes and cell never stretch, while
 * dragging or after. Its middle stays where the selection puts it.
 */
export function sizeSpaceInSelection(space: IconSpace, size: { width: number; height: number }, stretch: { x: number; y: number }): void {
  const middle = space.getRelativeCenterPoint()
  const parent = space.group
  space.group = undefined
  space.spaceWidth = Math.max(SMALLEST, size.width)
  space.spaceHeight = Math.max(SMALLEST, size.height)
  space.set({ angle: 0, scaleX: 1, scaleY: 1 })
  space.removeAll()
  space.add(...spaceParts(spaceSize(space), space.spaceColor ?? GRAY, space.spaceRound))
  space.set({ scaleX: 1 / stretch.x, scaleY: 1 / stretch.y })
  space.group = parent
  space.setPositionByOrigin(middle, 'center', 'center')
  space.setCoords()
}

export function resizeIconSpace(space: IconSpace, size: { width?: number; height?: number }, smallest = SMALLEST): void {
  const box = spaceBox(space)
  space.spaceWidth = Math.max(Math.min(smallest, SMALLEST), size.width ?? box.width)
  space.spaceHeight = Math.max(Math.min(smallest, SMALLEST), size.height ?? box.height)
  refill(space, new Point(box.x + space.spaceWidth / 2, box.y + space.spaceHeight / 2))
}

export function iconSpaceAt(point: { x: number; y: number }, objects: readonly FabricObject[]): IconSpace | undefined {
  return objects.toReversed().find((object): object is IconSpace => {
    if (!isIconSpace(object) || !object.visible) return false
    const box = spaceBox(object)
    return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height
  })
}
