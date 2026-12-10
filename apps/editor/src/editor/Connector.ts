import { CORNER_ROUTES, MAX_BEND, drawArrow, arrowBounds, arrowStrokes, effectiveBend, routePoints, type ArrowLook, type ArrowSize, type EndDirs, type EndKind, type LineStyle, type MidMark, type Route } from '@biofigure-lab/ui/lib/arrow-geometry'
import { Control, FabricObject, Point, classRegistry, util, type TPointerEvent, type Transform } from 'fabric'

import { arrowSvg, type ConnectorEnd, type Side } from './connectors'
import type { XY } from './geometry'

const CONNECTOR_PROPERTIES = ['x1', 'y1', 'x2', 'y2', 'route', 'lineStyle', 'startEnd', 'endEnd', 'mid', 'bend', 'attachStart', 'attachEnd', 'attachStartSide', 'attachEndSide', 'startDir', 'endDir', 'outline', 'outlineWidth'] as const

export const MOVE_END_ACTION = 'moveArrowEnd'

export const BEND_ACTION = 'bendArrow'

export type Dir = 'up' | 'down' | 'left' | 'right'

const DIR_VECTORS: Record<Dir, XY> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }

export type ConnectorOptions = Partial<ArrowLook> & { stroke?: string; strokeWidth?: number }

export class Connector extends FabricObject {
  static type = 'Connector'

  declare x1: number
  declare y1: number
  declare x2: number
  declare y2: number
  declare route: Route
  declare lineStyle: LineStyle
  declare startEnd: EndKind
  declare endEnd: EndKind
  declare mid: MidMark
  declare bend?: number
  declare attachStart?: string
  declare attachEnd?: string
  declare attachStartSide?: Side
  declare attachEndSide?: Side
  declare startDir?: Dir
  declare endDir?: Dir
  declare outline?: string
  declare outlineWidth?: number

  constructor(options: Record<string, unknown> = {}) {
    super(options)
    this.x1 ??= 0
    this.y1 ??= 0
    this.x2 ??= 0
    this.y2 ??= 0
    this.route ??= 'straight'
    this.lineStyle ??= 'solid'
    this.startEnd ??= 'none'
    this.endEnd ??= 'filled'
    this.mid ??= 'none'
    this.set({
      fill: null,
      objectCaching: false,
      lockSkewingX: true,
      lockSkewingY: true,
    })
    // Fabric checks controls last-first, so the end handles win over the box handles, and those over the rotate areas.
    const made = Object.entries(FabricObject.createControls().controls)
    const rotateZones = made.filter(([key]) => key.startsWith('rotate-'))
    const boxHandles = made.filter(([key]) => ['tl', 'tr', 'bl', 'br', 'ml', 'mr', 'mt', 'mb'].includes(key))
    this.controls = { ...Object.fromEntries(rotateZones), ...Object.fromEntries(boxHandles), bend: bendControl(), p1: endControl(0), p2: endControl(1) }
  }

  static between(a: XY, b: XY, look: ArrowLook, paint: { stroke: string; strokeWidth: number }): Connector {
    const connector = new Connector({ ...paint, route: look.route, lineStyle: look.line, startEnd: look.start, endEnd: look.end, mid: look.mid, ...(look.bend !== undefined && { bend: look.bend }) })
    connector.setPagePoints(a, b)
    return connector
  }

  get look(): ArrowLook {
    return { route: this.route, line: this.lineStyle, start: this.startEnd, end: this.endEnd, mid: this.mid, ...(this.bend !== undefined && { bend: this.bend }) }
  }

  get effectiveBend(): number {
    const [a, b] = [{ x: this.x1, y: this.y1 }, { x: this.x2, y: this.y2 }]
    return effectiveBend(a, b, this.bend)
  }

  setLook(look: Partial<ArrowLook>): void {
    const { route, line, start, end, mid, bend } = { ...this.look, ...look }
    const [a, b] = this.pagePoints()
    this.set({ route, lineStyle: line, startEnd: start, endEnd: end, mid, bend, ...(route !== this.route && { startDir: undefined, endDir: undefined }) })
    this.setPagePoints(a, b)
  }

  get size(): ArrowSize {
    return { outline: this.outline ? (this.outlineWidth ?? 0) : 0 }
  }

  ownDirs(): EndDirs | undefined {
    const start = this.startDir && DIR_VECTORS[this.startDir]
    const end = this.endDir && DIR_VECTORS[this.endDir]
    return start || end ? { ...(start && { start }), ...(end && { end }) } : undefined
  }

  setSideNormals(normals: { start?: XY | null; end?: XY | null }): void {
    const turn = util.degreesToRadians(this.angle)
    const own = (normal: XY | null | undefined, kept: Dir | undefined): Dir | undefined => {
      if (normal === undefined) return kept
      if (normal === null) return undefined
      const x = normal.x * Math.cos(turn) + normal.y * Math.sin(turn)
      const y = -normal.x * Math.sin(turn) + normal.y * Math.cos(turn)
      return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'
    }
    this.set({ startDir: own(normals.start, this.startDir), endDir: own(normals.end, this.endDir) })
  }

  ends(): [ConnectorEnd, ConnectorEnd] {
    const [a, b] = this.pagePoints()
    return [
      { point: a, ...(this.attachStart && { attach: this.attachStart }), ...(this.attachStart && this.attachStartSide && { side: this.attachStartSide }) },
      { point: b, ...(this.attachEnd && { attach: this.attachEnd }), ...(this.attachEnd && this.attachEndSide && { side: this.attachEndSide }) },
    ]
  }

  pagePoints(): [XY, XY] {
    const matrix = this.calcTransformMatrix()
    const a = util.transformPoint(new Point(this.x1, this.y1), matrix)
    const b = util.transformPoint(new Point(this.x2, this.y2), matrix)
    return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }]
  }

  setPagePoints(a: XY, b: XY, normals?: { start?: XY | null; end?: XY | null }): void {
    if (normals) this.setSideNormals(normals)
    const turn = util.degreesToRadians(this.angle)
    const back = util.degreesToRadians(360 - this.angle)
    const [ownA, ownB] = [new Point(a).rotate(back), new Point(b).rotate(back)]
    const box = arrowBounds(ownA, ownB, this.look, this.strokeWidth, this.ownDirs(), this.size)
    const center = new Point(box.left + box.width / 2, box.top + box.height / 2)
    // Fabric adds the line width to the box itself.
    this.set({
      width: box.width - this.strokeWidth,
      height: box.height - this.strokeWidth,
      x1: ownA.x - center.x,
      y1: ownA.y - center.y,
      x2: ownB.x - center.x,
      y2: ownB.y - center.y,
      dirty: true,
    })
    this.setPositionByOrigin(center.rotate(turn), 'center', 'center')
    const path = routePoints(ownA, ownB, this.route, this.ownDirs(), this.bend)
    const spread = (axis: 'x' | 'y') => Math.max(...path.map((p) => p[axis])) - Math.min(...path.map((p) => p[axis]))
    const [across, down] = [spread('x') > 1, spread('y') > 1]
    this.setControlsVisibility({ ml: across, mr: across, mt: down, mb: down })
    this.setCoords()
  }

  squareUp(): void {
    if (this.angle === 0 || CORNER_ROUTES.has(this.route) || this.group) return
    const [a, b] = this.pagePoints()
    this.set({ angle: 0 })
    this.setPagePoints(a, b)
  }

  bakeScale(originX: string, originY: string): void {
    const [sx, sy] = [this.scaleX, this.scaleY]
    if (sx === 1 && sy === 1) return
    const anchor = this.getPointByOrigin(originX as 'left', originY as 'top')
    // The full box at scale 1 (Fabric adds the line width round it), and the ends inside it.
    const [w, h] = [this.width + this.strokeWidth, this.height + this.strokeWidth]
    const ends = [
      { x: this.x1, y: this.y1 },
      { x: this.x2, y: this.y2 },
    ]
    const along = (axis: 'x' | 'y', origin: string, size: number, scale: number) => {
      const values = ends.map((end) => end[axis])
      const [low, high] = [Math.min(...values), Math.max(...values)]
      const [padLow, padHigh] = [low + size / 2, size / 2 - high]
      const inner = high - low
      const k = inner > 0 ? Math.max(0, size * scale - padLow - padHigh) / inner : 1
      return (value: number) => {
        if (origin === 'left' || origin === 'top') return padLow + (value - low) * k
        if (origin === 'right' || origin === 'bottom') return -(padHigh + (high - value) * k)
        return -(size * scale) / 2 + padLow + (value - low) * k
      }
    }
    const fx = along('x', originX, w, sx)
    const fy = along('y', originY, h, sy)
    const turn = util.degreesToRadians(this.angle)
    const toPage = (end: XY): XY => {
      const [dx, dy] = [fx(end.x), fy(end.y)]
      return { x: anchor.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: anchor.y + dx * Math.sin(turn) + dy * Math.cos(turn) }
    }
    const [before, after] = [this.pagePoints(), ends.map(toPage) as [XY, XY]]
    const moved = (i: 0 | 1) => Math.hypot(after[i].x - before[i].x, after[i].y - before[i].y) > 0.5
    if (moved(0)) this.set({ attachStart: undefined, attachStartSide: undefined })
    if (moved(1)) this.set({ attachEnd: undefined, attachEndSide: undefined })
    this.set({ scaleX: 1, scaleY: 1 })
    this.setPagePoints(after[0], after[1])
  }

  endNear(point: XY, reach: number): 0 | 1 | undefined {
    const index = this.pagePoints().findIndex((end) => Math.hypot(end.x - point.x, end.y - point.y) <= reach)
    return index === -1 ? undefined : (index as 0 | 1)
  }

  drawing(): ReturnType<typeof drawArrow> {
    return drawArrow({ x: this.x1, y: this.y1 }, { x: this.x2, y: this.y2 }, this.look, this.strokeWidth, this.ownDirs(), this.size)
  }

  _render(ctx: CanvasRenderingContext2D): void {
    const color = typeof this.stroke === 'string' ? this.stroke : '#000000'
    const { outline = 0 } = this.size
    ctx.save()
    ctx.miterLimit = 10
    for (const part of arrowStrokes(this.drawing(), this.strokeWidth, outline)) {
      const paint = part.role === 'outline' ? this.outline! : color
      ctx.strokeStyle = paint
      ctx.fillStyle = paint
      ctx.lineWidth = part.width
      ctx.lineCap = part.cap
      ctx.lineJoin = part.join
      ctx.setLineDash(part.dash ?? [])
      const path = new Path2D(part.d)
      if (part.filled) ctx.fill(path)
      if (part.width > 0) ctx.stroke(path)
    }
    ctx.restore()
  }

  _toSVG(): string[] {
    const stroke = typeof this.stroke === 'string' ? this.stroke : '#000000'
    const { outline = 0 } = this.size
    return [`<g opacity="${this.opacity}">\n`, ...arrowSvg(this.drawing(), { stroke, strokeWidth: this.strokeWidth, ...(outline > 0 && { outline: this.outline, outlineWidth: outline }) }), '</g>\n']
  }

  toObject<T extends Omit<Record<string, unknown>, keyof this>, K extends keyof T = never>(propertiesToInclude: K[] = []): Record<string, unknown> {
    return super.toObject([...propertiesToInclude, ...CONNECTOR_PROPERTIES] as K[]) as Record<string, unknown>
  }
}
classRegistry.setClass(Connector)

export const END_HANDLE_SIZE_PX = 11

const END_HANDLE_RADIUS_PX = 5

const END_HANDLE_GAP_PX = END_HANDLE_RADIUS_PX + 1

const grabOffsets = new WeakMap<Transform, XY>()

function screenEnd(object: Connector, index: 0 | 1): { end: Point; out: XY } {
  const matrix = util.multiplyTransformMatrices(object.getViewportTransform(), object.calcTransformMatrix())
  const path = routePoints({ x: object.x1, y: object.y1 }, { x: object.x2, y: object.y2 }, object.route, object.ownDirs(), object.bend)
  const [end, before] = (index === 0 ? path.slice(0, 2) : path.slice(-2).reverse()).map((p) => util.transformPoint(new Point(p.x, p.y), matrix)) as [Point, Point]
  const length = Math.hypot(end.x - before.x, end.y - before.y)
  return { end, out: length === 0 ? { x: 0, y: 0 } : { x: (end.x - before.x) / length, y: (end.y - before.y) / length } }
}

export type ArrowEndSnapper = (point: XY, arrow: FabricObject, event: TPointerEvent, end: 0 | 1) => XY

const BEND_SLOP_PX = 3

function bendPoint(object: Connector): XY {
  const bow = object.effectiveBend
  const own = new Point((object.x1 + object.x2) / 2 + (object.y2 - object.y1) * bow, (object.y1 + object.y2) / 2 - (object.x2 - object.x1) * bow)
  return util.transformPoint(own, object.calcTransformMatrix())
}

const bendPresses = new WeakMap<Transform, { x: number; y: number; offset: XY; moved: boolean }>()

function bendControl(): Control {
  return new Control({
    actionName: BEND_ACTION,
    cursorStyle: 'grab',
    sizeX: END_HANDLE_SIZE_PX + 2,
    sizeY: END_HANDLE_SIZE_PX + 2,
    getVisibility: (object) => (object as Connector).route === 'curved',
    positionHandler: (_dim, _finalMatrix, object: Connector) => util.transformPoint(new Point(bendPoint(object)), object.getViewportTransform()),
    mouseDownHandler: (_event: TPointerEvent, transform: Transform, x: number, y: number) => {
      const at = bendPoint(transform.target as Connector)
      bendPresses.set(transform, { x, y, offset: { x: x - at.x, y: y - at.y }, moved: false })
      return false
    },
    actionHandler: (_event: TPointerEvent, transform: Transform, x: number, y: number) => {
      const connector = transform.target as Connector
      const press = bendPresses.get(transform)
      if (!press) return false
      press.moved ||= Math.hypot(x - press.x, y - press.y) * (connector.canvas?.getZoom() ?? 1) >= BEND_SLOP_PX
      if (!press.moved) return false
      const own = util.transformPoint(new Point(x - press.offset.x, y - press.offset.y), util.invertTransform(connector.calcTransformMatrix()))
      const [dx, dy] = [connector.x2 - connector.x1, connector.y2 - connector.y1]
      const length = dx * dx + dy * dy
      if (length === 0) return false
      const across = (own.x - (connector.x1 + connector.x2) / 2) * dy - (own.y - (connector.y1 + connector.y2) / 2) * dx
      connector.setLook({ bend: Math.max(-MAX_BEND, Math.min(MAX_BEND, across / length)) })
      return true
    },
    render: renderRoundHandle,
  })
}

function renderRoundHandle(ctx: CanvasRenderingContext2D, left: number, top: number): void {
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#2563eb'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(left, top, END_HANDLE_RADIUS_PX, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function endControl(index: 0 | 1): Control {
  return new Control({
    actionName: MOVE_END_ACTION,
    cursorStyle: 'crosshair',
    sizeX: END_HANDLE_SIZE_PX,
    sizeY: END_HANDLE_SIZE_PX,
    positionHandler: (_dim, _finalMatrix, object: Connector) => {
      const { end, out } = screenEnd(object, index)
      return new Point(end.x + out.x * END_HANDLE_GAP_PX, end.y + out.y * END_HANDLE_GAP_PX)
    },
    shouldActivate(key, object, pointer, corners) {
      const { end } = screenEnd(object as Connector, index)
      const onEnd = Math.hypot(pointer.x - end.x, pointer.y - end.y) <= END_HANDLE_SIZE_PX / 2
      return Control.prototype.shouldActivate.call(this, key, object, pointer, corners) || (object.canvas?.getActiveObject() === object && onEnd)
    },
    mouseDownHandler: (_event: TPointerEvent, transform: Transform, x: number, y: number) => {
      const end = (transform.target as Connector).pagePoints()[index]
      grabOffsets.set(transform, { x: x - end.x, y: y - end.y })
      return false
    },
    actionHandler: (event: TPointerEvent, transform: Transform, x: number, y: number) => {
      const connector = transform.target as Connector
      const offset = grabOffsets.get(transform) ?? { x: 0, y: 0 }
      const free = { x: x - offset.x, y: y - offset.y }
      const snapper = (connector.canvas as { snapArrowEnd?: ArrowEndSnapper } | undefined)?.snapArrowEnd
      const point = snapper ? snapper(free, connector, event, index) : free
      const [a, b] = connector.pagePoints()
      if (index === 0) connector.set({ attachStart: undefined, attachStartSide: undefined })
      else connector.set({ attachEnd: undefined, attachEndSide: undefined })
      connector.setPagePoints(index === 0 ? point : a, index === 0 ? b : point)
      return true
    },
    render: renderRoundHandle,
  })
}
