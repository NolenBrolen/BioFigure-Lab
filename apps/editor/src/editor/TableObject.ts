import { Control, FabricObject, Group, Point, classRegistry, util, type TMat2D, type TPointerEvent, type Transform } from 'fabric'

import type { XY } from './geometry'
import {
  cellAt,
  drawTable,
  forgetMeasures,
  measureText,
  fitCol,
  moveCol,
  moveRow,
  resizeCol,
  resizeRow,
  rowHeightsOf,
  runTableCommand,
  scaleTable,
  tableSize,
  tableSvg,
  textStart,
  wholeCol,
  wholeRow,
  type CellRange,
  type TableData,
  type TableDrawing,
  type TableText,
} from './table-model'
import { BOLD_WEIGHT } from './table-model'
import { DEFAULT_FONT, fontByName, loadFontFace } from './fonts'

/** What Fabric reports as the action while a column or row bar is dragged. */
export const RESIZE_CELLS_ACTION = 'resizeTableCells'
/** What Fabric reports as the action while a column or row tab is dragged. */
export const MOVE_LINE_ACTION = 'moveTableLine'
export const ADD_LINE_ACTION = 'addTableLine'

const fontFor = (text: Pick<TableText, 'size' | 'bold' | 'font'>) => `${text.bold ? BOLD_WEIGHT : 400} ${text.size}px ${text.font}`

const sumTo = (sizes: number[], index: number) => sizes.slice(0, index).reduce((a, b) => a + b, 0)
const lineSizes = (table: TableData, axis: 'r' | 'c') => (axis === 'c' ? table.colWidths : rowHeightsOf(table))

export class TableObject extends FabricObject {
  static type = 'Table'

  declare table: TableData
  private picked: CellRange | undefined
  get cellRange(): CellRange | undefined {
    return this.picked
  }
  set cellRange(range: CellRange | undefined) {
    this.picked = range
    this.hoverCursor = range ? 'cell' : null
  }
  editingCell: { r: number; c: number } | undefined
  /**
   * A column or row tab being dragged: which one, the gap it would land in,
   * where the pointer is along the table and where on the column or row it
   * was grabbed (both in the table's own space).
   */
  dragging: { axis: 'r' | 'c'; from: number; to: number; at: number; grab: number } | undefined

  constructor(options: Record<string, unknown> & { table: TableData }) {
    super(options as Record<string, unknown>)
    this.rebuildControls()
    this.set({ ...tableSize(this.table), fill: null, stroke: null, strokeWidth: 0, objectCaching: false })
    this.loadFont()
  }

  private loadedFont: string | undefined
  private loadFont(): void {
    const name = this.table.fontFamily ?? DEFAULT_FONT.name
    if (name === this.loadedFont) return
    this.loadedFont = name
    const font = fontByName(name) ?? DEFAULT_FONT
    void Promise.all([loadFontFace(font, 400, false), loadFontFace(font, BOLD_WEIGHT, false)]).then(() => {
      forgetMeasures()
      this.setTable(this.table)
      this.canvas?.requestRenderAll()
    })
  }

  setTable(table: TableData): void {
    const corner = this.getPointByOrigin('left', 'top')
    this.table = table
    this.set({ ...tableSize(table), dirty: true })
    this.loadFont()
    this.setPositionByOrigin(corner, 'left', 'top')
    this.rebuildControls()
    this.setCoords()
  }

  /** The column whose resize bar is at a screen point, while the table is selected. */
  columnBarAt(viewportPoint: Point): number | undefined {
    const key = this.findControl(viewportPoint)?.key
    return key?.startsWith('tableColBar') ? Number(key.slice('tableColBar'.length)) : undefined
  }

  /** Make a column as wide as its longest text. False when nothing changed. */
  fitColumn(index: number): boolean {
    const table = fitCol(this.table, index, measureText)
    if (table === this.table) return false
    this.setTable(table)
    return true
  }

  bakeScale(): void {
    if (this.scaleX === 1 && this.scaleY === 1) return
    const corner = this.getPointByOrigin('left', 'top')
    const table = scaleTable(this.table, this.scaleX, this.scaleY)
    this.set({ scaleX: 1, scaleY: 1 })
    this.setPositionByOrigin(corner, 'left', 'top')
    this.setTable(table)
  }

  /** A page point in the table's own space (top-left corner at 0, 0). */
  toTableSpace(point: XY): XY {
    const local = util.transformPoint(new Point(point.x, point.y), util.invertTransform(this.calcTransformMatrix()))
    return { x: local.x + this.width / 2, y: local.y + this.height / 2 }
  }

  cellAtPoint(point: XY): { r: number; c: number } | undefined {
    const local = this.toTableSpace(point)
    return cellAt(this.table, local.x, local.y)
  }

  dropGap(axis: 'r' | 'c', point: XY): number {
    const local = this.toTableSpace(point)
    const at = axis === 'c' ? local.x : local.y
    const sizes = lineSizes(this.table, axis)
    let best = 0
    for (let gap = 1; gap <= sizes.length; gap++) {
      if (Math.abs(at - sumTo(sizes, gap)) < Math.abs(at - sumTo(sizes, best))) best = gap
    }
    return best
  }

  finishDrag(): void {
    const drag = this.dragging
    this.dragging = undefined
    if (!drag) return
    const table = drag.axis === 'c' ? moveCol(this.table, drag.from, drag.to) : moveRow(this.table, drag.from, drag.to)
    if (table === this.table) return
    this.setTable(table)
    const landed = drag.to > drag.from ? drag.to - 1 : drag.to
    this.cellRange = drag.axis === 'c' ? wholeCol(table, landed) : wholeRow(table, landed)
  }

  _render(ctx: CanvasRenderingContext2D): void {
    const drawing = drawTable(this.table)
    ctx.save()
    ctx.translate(-this.width / 2, -this.height / 2)
    this.renderContents(ctx, drawing)
    this.renderPicked(ctx)
    this.renderDrag(ctx, drawing)
    ctx.restore()
  }

  private renderContents(ctx: CanvasRenderingContext2D, drawing: TableDrawing): void {
    for (const f of drawing.fills) {
      ctx.fillStyle = f.color
      ctx.fillRect(f.x, f.y, f.width, f.height)
    }
    ctx.strokeStyle = drawing.lineColor
    ctx.lineCap = 'square'
    for (const l of drawing.lines) {
      ctx.lineWidth = l.width
      ctx.beginPath()
      ctx.moveTo(l.x1, l.y1)
      ctx.lineTo(l.x2, l.y2)
      ctx.stroke()
    }
    const editing = this.editingCell
    for (const text of drawing.texts) {
      if (editing?.r === text.r && editing.c === text.c) continue
      ctx.font = fontFor(text)
      ctx.fillStyle = text.color
      ctx.fillText(text.text, textStart(text, ctx.measureText(text.text).width), text.y)
    }
  }

  private renderPicked(ctx: CanvasRenderingContext2D): void {
    const range = this.cellRange
    if (!range || this.dragging || !this.canvas || this.canvas.getActiveObject() !== this) return
    const x0 = sumTo(this.table.colWidths, range.c0)
    const y0 = sumTo(rowHeightsOf(this.table), range.r0)
    const w = sumTo(this.table.colWidths, range.c1 + 1) - x0
    const h = sumTo(rowHeightsOf(this.table), range.r1 + 1) - y0
    ctx.fillStyle = 'rgba(37, 99, 235, 0.08)'
    ctx.fillRect(x0, y0, w, h)
    ctx.strokeStyle = '#2563eb'
    ctx.lineWidth = 2 / (this.canvas.getZoom() || 1)
    ctx.strokeRect(x0, y0, w, h)
  }

  private renderDrag(ctx: CanvasRenderingContext2D, drawing: TableDrawing): void {
    const drag = this.dragging
    if (!drag) return
    const along = drag.axis === 'c'
    const sizes = lineSizes(this.table, drag.axis)
    const start = sumTo(sizes, drag.from)
    const size = sizes.at(drag.from) ?? 0
    const zoom = this.canvas?.getZoom() ?? 1
    const slot = (offset: number): [number, number, number, number] => (along ? [start + offset, 0, size, this.height] : [0, start + offset, this.width, size])
    ctx.fillStyle = '#f1f5f9'
    ctx.fillRect(...slot(0))
    const gap = sumTo(sizes, drag.to)
    ctx.strokeStyle = '#2563eb'
    ctx.lineWidth = 3 / zoom
    ctx.beginPath()
    if (along) {
      ctx.moveTo(gap, 0)
      ctx.lineTo(gap, this.height)
    } else {
      ctx.moveTo(0, gap)
      ctx.lineTo(this.width, gap)
    }
    ctx.stroke()
    const shift = drag.at - drag.grab - start
    ctx.save()
    ctx.shadowColor = 'rgba(15, 23, 42, 0.25)'
    ctx.shadowBlur = 12 / zoom
    ctx.shadowOffsetY = 4 / zoom
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(...slot(shift))
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.rect(...slot(shift))
    ctx.clip()
    ctx.translate(along ? shift : 0, along ? 0 : shift)
    this.renderContents(ctx, drawing)
    ctx.restore()
    ctx.strokeStyle = '#2563eb'
    ctx.lineWidth = 1.5 / zoom
    ctx.strokeRect(...slot(shift))
  }

  _toSVG(): string[] {
    return [`<g opacity="${this.opacity}">\n`, ...tableSvg(this.table, measureText, { x: -this.width / 2, y: -this.height / 2 }), '</g>\n']
  }

  toObject<T extends Omit<Record<string, unknown>, keyof this>, K extends keyof T = never>(propertiesToInclude: K[] = []): Record<string, unknown> {
    return super.toObject([...propertiesToInclude, 'table'] as K[]) as Record<string, unknown>
  }

  private rebuildControls(): void {
    const base = Object.fromEntries(Object.entries(this.controls).filter(([key]) => !key.startsWith('table')))
    const extra: Record<string, Control> = {}
    for (const i of this.table.colWidths.keys()) extra[`tableColTab${i}`] = lineTab('c', i)
    for (const i of this.table.rowHeights.keys()) extra[`tableRowTab${i}`] = lineTab('r', i)
    // Fabric checks controls last-first, so the resize bars win where they meet the tabs.
    for (const i of this.table.colWidths.keys()) extra[`tableColBar${i}`] = boundaryControl('c', i)
    for (const i of this.table.rowHeights.keys()) extra[`tableRowBar${i}`] = boundaryControl('r', i)
    extra.tableAddCol = addControl('c')
    extra.tableAddRow = addControl('r')
    this.controls = { ...base, ...extra }
  }
}
classRegistry.setClass(TableObject)

export type HeldTables = {
  holder: FabricObject
  scaleX: number
  scaleY: number
  tables: { table: TableObject; data: TableData; scaleX: number; scaleY: number; angle: number }[]
}

/** Note the tables inside `holder` before it is resized; undefined when it holds none. */
export function holdTables(holder: FabricObject): HeldTables | undefined {
  const within = (object: FabricObject, angle: number): HeldTables['tables'] => {
    if (object instanceof TableObject) return [{ table: object, data: object.table, scaleX: object.scaleX, scaleY: object.scaleY, angle }]
    return object instanceof Group ? object.getObjects().flatMap((child) => within(child, angle + child.angle)) : []
  }
  const tables = holder instanceof Group ? within(holder, 0) : []
  return tables.length > 0 ? { holder, scaleX: holder.scaleX, scaleY: holder.scaleY, tables } : undefined
}

export function keepTablesUnstretched(held: HeldTables): void {
  const fx = Math.abs(held.holder.scaleX / held.scaleX)
  const fy = Math.abs(held.holder.scaleY / held.scaleY)
  for (const { table, data, scaleX, scaleY, angle } of held.tables) {
    const turn = util.degreesToRadians(angle)
    const across = Math.hypot(fx * Math.cos(turn), fy * Math.sin(turn))
    const down = Math.hypot(fx * Math.sin(turn), fy * Math.cos(turn))
    const center = table.getRelativeCenterPoint()
    table.setTable(scaleTable(data, across, down))
    table.set({ scaleX: scaleX / across, scaleY: scaleY / down })
    table.setPositionByOrigin(center, 'center', 'center')
    table.setCoords()
  }
}

const STRIP_PX = 14
const TAB_GAP_PX = 10
const ADD_BUTTON_PX = 18

const toScreen = (object: TableObject): TMat2D => util.multiplyTransformMatrices(object.getViewportTransform(), object.calcTransformMatrix())

function outside(object: TableObject, local: Point, axis: 'r' | 'c', out: number): Point {
  const onScreen = util.transformPoint(local, toScreen(object))
  const away = axis === 'c' ? new Point(0, -out) : new Point(-out, 0)
  return onScreen.add(util.rotateVector(away, util.degreesToRadians(object.getTotalAngle())))
}

function screenScale(object: TableObject, axis: 'r' | 'c'): number {
  const m = toScreen(object)
  return axis === 'c' ? Math.hypot(m[0], m[1]) : Math.hypot(m[2], m[3])
}

function drawPill(ctx: CanvasRenderingContext2D, object: TableObject, at: XY, w: number, h: number, paint: (pen: CanvasRenderingContext2D) => void): void {
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.rotate(util.degreesToRadians(object.getTotalAngle()))
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2)
  paint(ctx)
  ctx.restore()
}

function isPicked(object: TableObject, axis: 'r' | 'c', index: number): boolean {
  const range = object.cellRange
  if (!range) return false
  const { colWidths, rowHeights } = object.table
  return axis === 'c'
    ? range.c0 <= index && range.c1 >= index && range.r0 === 0 && range.r1 === rowHeights.length - 1
    : range.r0 <= index && range.r1 >= index && range.c0 === 0 && range.c1 === colWidths.length - 1
}

function lineTab(axis: 'r' | 'c', index: number): Control {
  const along = axis === 'c'
  const control: Control = new Control({
    actionName: MOVE_LINE_ACTION,
    cursorStyle: 'grab',
    sizeX: 10,
    sizeY: 10,
    positionHandler: (_dim, _finalMatrix, object: TableObject) => {
      const sizes = lineSizes(object.table, axis)
      const middle = sumTo(sizes, index) + (sizes.at(index) ?? 0) / 2
      const local = along ? new Point(middle - object.width / 2, -object.height / 2) : new Point(-object.width / 2, middle - object.height / 2)
      const full = (sizes.at(index) ?? 0) * screenScale(object, axis)
      const length = Math.max(6, full - Math.min(TAB_GAP_PX, full * 0.3))
      control.sizeX = along ? length : 10
      control.sizeY = along ? 10 : length
      return outside(object, local, axis, STRIP_PX)
    },
    mouseDownHandler: (_event, transform) => {
      const table = transform.target as TableObject
      table.cellRange = along ? wholeCol(table.table, index) : wholeRow(table.table, index)
      table.canvas?.requestRenderAll()
      return false
    },
    actionHandler: (_event, transform, x, y) => {
      const table = transform.target as TableObject
      const local = table.toTableSpace({ x, y })
      const at = along ? local.x : local.y
      const grab = table.dragging?.grab ?? at - sumTo(lineSizes(table.table, axis), index)
      table.dragging = { axis, from: index, to: table.dropGap(axis, { x, y }), at, grab }
      return true
    },
    render: (ctx, left, top, _style, object: TableObject) => {
      const picked = isPicked(object, axis, index) || object.dragging?.from === index && object.dragging.axis === axis
      drawPill(ctx, object, { x: left, y: top }, along ? control.sizeX : 6, along ? 6 : control.sizeY, (pen) => {
        pen.fillStyle = picked ? '#2563eb' : '#e2e8f0'
        pen.strokeStyle = picked ? '#2563eb' : '#94a3b8'
        pen.lineWidth = 1
        pen.fill()
        pen.stroke()
      })
    },
  })
  return control
}

function boundaryControl(axis: 'r' | 'c', index: number): Control {
  const along = axis === 'c'
  return new Control({
    actionName: RESIZE_CELLS_ACTION,
    cursorStyle: along ? 'col-resize' : 'row-resize',
    sizeX: along ? 8 : 14,
    sizeY: along ? 14 : 8,
    positionHandler: (_dim, _finalMatrix, object: TableObject) => {
      const at = sumTo(lineSizes(object.table, axis), index + 1)
      const local = along ? new Point(at - object.width / 2, -object.height / 2) : new Point(-object.width / 2, at - object.height / 2)
      return outside(object, local, axis, STRIP_PX)
    },
    actionHandler: (_event: TPointerEvent, transform: Transform, x: number, y: number) => {
      const table = transform.target as TableObject
      const local = table.toTableSpace({ x, y })
      const start = sumTo(lineSizes(table.table, axis), index)
      table.setTable(along ? resizeCol(table.table, index, local.x - start) : resizeRow(table.table, index, local.y - start))
      return true
    },
    render: (ctx, left, top, _style, object: TableObject) => {
      drawPill(ctx, object, { x: left, y: top }, along ? 4 : 12, along ? 12 : 4, (pen) => {
        pen.fillStyle = '#ffffff'
        pen.strokeStyle = '#2563eb'
        pen.lineWidth = 1.5
        pen.fill()
        pen.stroke()
      })
    },
  })
}

function addControl(axis: 'r' | 'c'): Control {
  const along = axis === 'c'
  return new Control({
    actionName: ADD_LINE_ACTION,
    cursorStyle: 'pointer',
    sizeX: ADD_BUTTON_PX,
    sizeY: ADD_BUTTON_PX,
    positionHandler: (_dim, _finalMatrix, object: TableObject) => {
      const local = along ? new Point(object.width / 2, 0) : new Point(0, object.height / 2)
      return outside(object, local, along ? 'r' : 'c', -(ADD_BUTTON_PX / 2 + 8))
    },
    mouseUpHandler: (event, transform) => {
      const table = transform.target as TableObject
      const count = along ? table.table.colWidths.length : table.table.rowHeights.length
      const last = along ? wholeCol(table.table, count - 1) : wholeRow(table.table, count - 1)
      const result = runTableCommand(table.table, last, along ? 'col-right' : 'row-below')
      table.setTable(result.table)
      table.cellRange = result.range
      table.canvas?.fire('object:modified', { target: table, e: event, action: ADD_LINE_ACTION })
      table.canvas?.requestRenderAll()
      return true
    },
    render: (ctx, left, top, _style, object: TableObject) => {
      drawPill(ctx, object, { x: left, y: top }, ADD_BUTTON_PX, ADD_BUTTON_PX, (pen) => {
        pen.fillStyle = '#ffffff'
        pen.strokeStyle = '#2563eb'
        pen.lineWidth = 1.5
        pen.fill()
        pen.stroke()
        pen.beginPath()
        pen.moveTo(-4, 0)
        pen.lineTo(4, 0)
        pen.moveTo(0, -4)
        pen.lineTo(0, 4)
        pen.stroke()
      })
    },
  })
}
