import { Control, FabricObject, Point, classRegistry, util, type TMat2D } from 'fabric'

import type { ChartLine } from './chart-axis-style'
import { chartSvg, columnHalf, dotCorners, drawChart, sameRole, textBox, textLeft, TITLE_WEIGHT, withDefaults, type ChartData, type ChartDrawing, type ChartText, type Measure, type TextRole } from './chart-model'
import { fillScriptText, keepScripts, scriptMeasure } from './chart-text'
import type { XY } from './geometry'
import { hasXColumn, isDistributionPlot, isEstimation, isForest, isPie, isRaster, isSankey, isSurvival, isXyPreset } from '@biofigure-lab/ui/lib/graph-kinds'

/** What Fabric reports as the action while the space between groups is dragged. */
export const SPACING_ACTION = 'chartSpacing'
/** What Fabric reports as the action while the side of a bar is dragged. */
export const BAR_WIDTH_ACTION = 'chartBarWidth'
export const CHART_HANDLE = 'chart'
export const ALL_HANDLES = 'all'
import { DEFAULT_FONT, fontByName, loadFontFace } from './fonts'

let measuring: CanvasRenderingContext2D | null | undefined
export const measureText: Measure = (text, size, font, bold) => {
  measuring ??= document.createElement('canvas').getContext('2d')
  if (!measuring) return text.length * size * 0.55
  measuring.font = `${bold ? TITLE_WEIGHT : 400} ${size}px ${font}`
  return measuring.measureText(text).width
}

export class ChartObject extends FabricObject {
  static type = 'Chart'

  declare chart: ChartData

  constructor(options: Record<string, unknown> & { chart: ChartData }) {
    super(options as Record<string, unknown>)
    this.chart = withDefaults(this.chart)
    this.rebuildControls()
    this.set({ width: this.chart.width, height: this.chart.height, fill: null, stroke: null, strokeWidth: 0, objectCaching: false })
    this.loadFont()
  }

  private loadedFont: string | undefined
  private loadFont(): void {
    const name = this.chart.fontFamily
    if (name === this.loadedFont) return
    this.loadedFont = name
    void loadFontFace(fontByName(name) ?? DEFAULT_FONT, 400, false).then(() => {
      this.set({ dirty: true })
      this.canvas?.requestRenderAll()
    })
  }

  editingText: ChartText['role'] | undefined

  hoverHandle: string | undefined
  dragging: { key: string; startX: number; chart: ChartData } | undefined

  private drawn: { chart: ChartData; drawing: ChartDrawing } | undefined
  drawing(): ChartDrawing {
    if (this.drawn?.chart !== this.chart) this.drawn = { chart: this.chart, drawing: drawChart(this.chart, measureText) }
    return this.drawn.drawing
  }

  toChartSpace(point: XY): XY {
    const local = util.transformPoint(new Point(point.x, point.y), util.invertTransform(this.calcTransformMatrix()))
    return { x: local.x + this.width / 2, y: local.y + this.height / 2 }
  }

  toScreen(local: XY): Point {
    return util.transformPoint(new Point(local.x - this.width / 2, local.y - this.height / 2), toScreen(this))
  }

  textAt(point: XY): ChartText | undefined {
    const local = this.toChartSpace(point)
    const pad = 2
    return this.drawing()
      .texts.toReversed()
      .find((t) => {
        const box = textBox(t, measureText)
        return local.x >= box.x - pad && local.x <= box.x + box.width + pad && local.y >= box.y - pad && local.y <= box.y + box.height + pad
      })
  }

  partCorners(role: TextRole): Point[] | undefined {
    const local = this.partLocalBox(role)
    if (!local) return undefined
    const { left, top, right, bottom } = local
    const corners = [this.toScreen({ x: left, y: top }), this.toScreen({ x: right, y: top }), this.toScreen({ x: right, y: bottom }), this.toScreen({ x: left, y: bottom })]
    const center = new Point(corners.reduce((sum, c) => sum + c.x, 0) / 4, corners.reduce((sum, c) => sum + c.y, 0) / 4)
    return corners.map((c) => {
      const length = Math.hypot(c.x - center.x, c.y - center.y) || 1
      return new Point(c.x + ((c.x - center.x) / length) * 4, c.y + ((c.y - center.y) / length) * 4)
    })
  }

  partBox(role: TextRole): { left: number; top: number; width: number; height: number } | undefined {
    const local = this.partLocalBox(role)
    if (!local) return undefined
    const matrix = this.calcTransformMatrix()
    const corners = [
      { x: local.left, y: local.top },
      { x: local.right, y: local.top },
      { x: local.right, y: local.bottom },
      { x: local.left, y: local.bottom },
    ].map(({ x, y }) => util.transformPoint(new Point(x - this.width / 2, y - this.height / 2), matrix))
    const left = Math.min(...corners.map((c) => c.x))
    const top = Math.min(...corners.map((c) => c.y))
    return { left, top, width: Math.max(...corners.map((c) => c.x)) - left, height: Math.max(...corners.map((c) => c.y)) - top }
  }

  private partLocalBox(role: TextRole): { left: number; top: number; right: number; bottom: number } | undefined {
    const boxes = this.drawing()
      .texts.filter((t) => sameRole(t.role, role))
      .map((t) => {
        const box = textBox(t, measureText)
        return role.kind === 'legend' ? { ...box, x: box.x - t.size * 1.4, width: box.width + t.size * 1.4 } : box
      })
    if (boxes.length === 0) return undefined
    const left = Math.min(...boxes.map((b) => b.x))
    const top = Math.min(...boxes.map((b) => b.y))
    const right = Math.max(...boxes.map((b) => b.x + b.width))
    const bottom = Math.max(...boxes.map((b) => b.y + b.height))
    return { left, top, right, bottom }
  }

  setChart(chart: ChartData): void {
    const corner = this.getPointByOrigin('left', 'top')
    this.chart = keepScripts(this.chart, chart)
    this.set({ width: chart.width, height: chart.height, dirty: true })
    this.loadFont()
    this.setPositionByOrigin(corner, 'left', 'top')
    if (!(`${CHART_HANDLE}BarR${chart.groups.length - 1}` in this.controls) || `${CHART_HANDLE}BarR${chart.groups.length}` in this.controls) this.rebuildControls()
    this.setCoords()
  }

  private rebuildControls(): void {
    const base = Object.fromEntries(Object.entries(this.controls).filter(([key]) => !key.startsWith(CHART_HANDLE)))
    const count = this.chart.groups.length
    const extra: Record<string, Control> = {}
    for (let i = 0; i < count - 1; i++) extra[`${CHART_HANDLE}Gap${i}`] = gapControl(i)
    for (let i = 0; i < count; i++) for (const side of [-1, 1] as const) extra[`${CHART_HANDLE}Bar${side < 0 ? 'L' : 'R'}${i}`] = barControl(i, side)
    this.controls = { ...extra, ...base }
  }

  bakeScale(): void {
    if (this.scaleX === 1 && this.scaleY === 1) return
    const width = Math.max(this.chart.width * this.scaleX, 60)
    const height = Math.max(this.chart.height * this.scaleY, 45)
    const corner = this.getPointByOrigin('left', 'top')
    this.set({ scaleX: 1, scaleY: 1 })
    this.setPositionByOrigin(corner, 'left', 'top')
    this.setChart({ ...this.chart, width, height, grown: undefined })
  }

  settleStretch(): void {
    const total = util.qrDecompose(this.calcTransformMatrix())
    const x = Math.abs(total.scaleX)
    const y = Math.abs(total.scaleY)
    if (Math.abs(x - 1) < 1e-6 && Math.abs(y - 1) < 1e-6) return
    const center = this.getRelativeCenterPoint()
    const width = Math.max(this.chart.width * x, 60)
    const height = Math.max(this.chart.height * y, 45)
    this.set({ scaleX: this.scaleX / x, scaleY: this.scaleY / y, skewX: 0, skewY: 0 })
    this.setChart({ ...this.chart, width, height, grown: undefined })
    this.setPositionByOrigin(center, 'center', 'center')
    this.setCoords()
  }

  _render(ctx: CanvasRenderingContext2D): void {
    const d = this.drawing()
    ctx.save()
    ctx.translate(-this.width / 2, -this.height / 2)
    for (const l of d.gridLines) strokeLine(ctx, l)
    for (const r of d.rects) {
      ctx.fillStyle = r.fill
      ctx.fillRect(r.x, r.y, r.width, r.height)
    }
    for (const band of d.bands ?? []) {
      ctx.beginPath()
      band.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
      ctx.closePath()
      ctx.fillStyle = band.fill
      ctx.fill()
    }
    ctx.lineCap = 'square'
    ctx.lineJoin = 'round'
    for (const g of d.polygons) {
      ctx.beginPath()
      g.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
      ctx.closePath()
      ctx.fillStyle = g.fill
      ctx.fill()
      ctx.strokeStyle = g.stroke
      ctx.lineWidth = g.width
      ctx.stroke()
    }
    for (const p of d.polylines) {
      ctx.beginPath()
      p.points.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
      ctx.strokeStyle = p.color
      ctx.lineWidth = p.width
      ctx.setLineDash(p.dash ?? [])
      ctx.stroke()
      ctx.setLineDash([])
    }
    for (const l of d.lines) strokeLine(ctx, l)
    for (const dot of d.dots) {
      ctx.beginPath()
      const corners = dotCorners(dot)
      if (corners) {
        corners.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)))
        ctx.closePath()
      } else ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2)
      ctx.fillStyle = dot.fill
      ctx.fill()
      if (dot.stroke) {
        ctx.strokeStyle = dot.stroke
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    const measure = scriptMeasure(measureText)
    const editing = this.editingText
    for (const t of d.texts) {
      if (editing && t.role.kind === editing.kind && (t.role.kind !== 'group' || editing.kind !== 'group' || t.role.index === editing.index)) continue
      const fontFor = (size: number) => `${t.bold ? TITLE_WEIGHT : 400} ${size}px ${t.font}`
      ctx.font = fontFor(t.size)
      ctx.fillStyle = t.color
      const width = measure(t.text, t.size, t.font, t.bold)
      const fill = (x: number, y: number) => fillScriptText(ctx, t.text, x, y, t.size, fontFor, measureText, t.font, t.bold)
      if (t.rotate) {
        ctx.save()
        ctx.translate(t.x, t.y)
        ctx.rotate(-Math.PI / 2)
        fill(-width / 2, t.size * 0.35)
        ctx.restore()
      } else if (t.angle) {
        ctx.save()
        ctx.translate(t.x, t.y)
        ctx.rotate((t.angle * Math.PI) / 180)
        fill(textLeft(t, width) - t.x, 0)
        ctx.restore()
      } else fill(textLeft(t, width), t.y)
    }
    ctx.restore()
  }

  _toSVG(): string[] {
    return [`<g opacity="${this.opacity}">\n`, ...chartSvg(this.chart, measureText, { x: -this.width / 2, y: -this.height / 2 }), '</g>\n']
  }

  toObject<T extends Omit<Record<string, unknown>, keyof this>, K extends keyof T = never>(propertiesToInclude: K[] = []): Record<string, unknown> {
    return super.toObject([...propertiesToInclude, 'chart'] as K[]) as Record<string, unknown>
  }
}

classRegistry.setClass(ChartObject)

function strokeLine(ctx: CanvasRenderingContext2D, l: ChartLine): void {
  ctx.beginPath()
  ctx.moveTo(l.x1, l.y1)
  ctx.lineTo(l.x2, l.y2)
  ctx.strokeStyle = l.color
  ctx.lineWidth = l.width
  ctx.lineCap = l.dash ? 'butt' : 'square'
  ctx.setLineDash(l.dash ?? [])
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineCap = 'square'
}

const toScreen = (object: ChartObject): TMat2D => util.multiplyTransformMatrices(object.getViewportTransform(), object.calcTransformMatrix())

function screenScale(object: ChartObject): { x: number; y: number } {
  const m = toScreen(object)
  return { x: Math.hypot(m[0], m[1]), y: Math.hypot(m[2], m[3]) }
}

const alongGroups = (chart: ChartObject, point: XY) => (chart.drawing().horizontal ? point.y : point.x)

function renderHandle(key: string, ctx: CanvasRenderingContext2D, left: number, top: number, object: ChartObject, control: Control): void {
  const strong = object.hoverHandle === key || object.dragging?.key === key
  if (!strong && object.hoverHandle !== ALL_HANDLES) return
  ctx.save()
  ctx.translate(left, top)
  ctx.rotate(util.degreesToRadians(object.getTotalAngle()))
  const w = control.sizeX
  const h = control.sizeY
  ctx.globalAlpha = strong ? 1 : 0.55
  ctx.fillStyle = 'rgba(37, 99, 235, 0.15)'
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, 3)
  ctx.fill()
  ctx.fillStyle = '#2563eb'
  if (object.drawing().horizontal) ctx.fillRect(-Math.min(8, w / 2 - 2), -1, Math.min(16, w - 4), 2)
  else ctx.fillRect(-1, -Math.min(8, h / 2 - 2), 2, Math.min(16, h - 4))
  ctx.restore()
}

function startDrag(key: string) {
  return (_event: unknown, transform: { target: FabricObject }, x: number, y: number) => {
    const chart = transform.target as ChartObject
    chart.dragging = { key, startX: alongGroups(chart, chart.toChartSpace({ x, y })), chart: chart.chart }
    return false
  }
}

function endDrag(_event: unknown, transform: { target: FabricObject }) {
  ;(transform.target as ChartObject).dragging = undefined
  return false
}

function gapControl(index: number): Control {
  const key = `${CHART_HANDLE}Gap${index}`
  const control: Control = new Control({
    actionName: SPACING_ACTION,
    cursorStyleHandler: (_event, _control, object) => ((object as ChartObject).drawing().horizontal ? 'ns-resize' : 'ew-resize'),
    getVisibility: (object: ChartObject) => object.chart.kind !== 'heatmap' && object.chart.kind !== 'venn' && !hasXColumn(object.chart.kind) && !isXyPreset(object.chart.kind) && !isDistributionPlot(object.chart.kind) && !isEstimation(object.chart.kind) && !isSurvival(object.chart.kind) && !isForest(object.chart.kind) && !isPie(object.chart.kind) && !isRaster(object.chart.kind) && !isSankey(object.chart.kind),
    positionHandler: (_dim, _finalMatrix, object: ChartObject) => {
      const { plot, horizontal } = object.drawing()
      const scale = screenScale(object)
      const across = Math.min(Math.max(plot.band * (1 - object.chart.barWidth) * (horizontal ? scale.y : scale.x) * 0.6, 14), 32)
      const along = Math.min(Math.max((horizontal ? plot.width * scale.x : plot.height * scale.y) * 0.55, 24), 90)
      control.sizeX = horizontal ? along : across
      control.sizeY = horizontal ? across : along
      return object.toScreen(horizontal ? { x: plot.left + plot.width / 2, y: plot.top + plot.band * (index + 1) } : { x: plot.left + plot.band * (index + 1), y: plot.top + plot.height / 2 })
    },
    mouseDownHandler: startDrag(key),
    mouseUpHandler: endDrag,
    actionHandler: (_event, transform, x, y) => {
      const chart = transform.target as ChartObject
      const start = chart.dragging
      if (!start) return false
      const before = withDefaults(start.chart)
      const { plot } = drawChart(before)
      const bar = plot.band * before.barWidth
      const dx = alongGroups(chart, chart.toChartSpace({ x, y })) - start.startX
      const gap = Math.max(plot.band - bar + dx / (index + 1.5), 2)
      const band = bar + gap
      const grown = (band - plot.band) * before.groups.length
      const size = drawChart(before).horizontal ? { height: Math.max(before.height + grown, 60) } : { width: Math.max(before.width + grown, 80) }
      chart.setChart({ ...chart.chart, ...size, barWidth: Math.min(Math.max(bar / band, 0.1), 0.95) })
      return true
    },
    render: (ctx, left, top, _style, object: ChartObject) => renderHandle(key, ctx, left, top, object, control),
  })
  return control
}

function barControl(index: number, side: -1 | 1): Control {
  const key = `${CHART_HANDLE}Bar${side < 0 ? 'L' : 'R'}${index}`
  const control: Control = new Control({
    actionName: BAR_WIDTH_ACTION,
    cursorStyleHandler: (_event, _control, object) => ((object as ChartObject).drawing().horizontal ? 'ns-resize' : 'ew-resize'),
    getVisibility: (object: ChartObject) => object.drawing().columns[index] !== undefined,
    positionHandler: (_dim, _finalMatrix, object: ChartObject) => {
      const column = object.drawing().columns[index] ?? { x: 0, y: 0, width: 0, height: 0 }
      const scale = screenScale(object)
      if (object.drawing().horizontal) {
        control.sizeX = Math.max(column.width * scale.x, 12)
        control.sizeY = 10
        return object.toScreen({ x: column.x + column.width / 2, y: side < 0 ? column.y : column.y + column.height })
      }
      control.sizeX = 10
      control.sizeY = Math.max(column.height * scale.y, 12)
      return object.toScreen({ x: side < 0 ? column.x : column.x + column.width, y: column.y + column.height / 2 })
    },
    mouseDownHandler: startDrag(key),
    mouseUpHandler: endDrag,
    actionHandler: (_event, transform, x, y) => {
      const chart = transform.target as ChartObject
      const { plot } = chart.drawing()
      const middle = (chart.drawing().horizontal ? plot.top : plot.left) + plot.band * (index + 0.5)
      const reach = Math.abs(alongGroups(chart, chart.toChartSpace({ x, y })) - middle)
      const half = reach / (columnHalf(chart.chart.kind, 1))
      const barWidth = Math.min(Math.max((2 * half) / plot.band, 0.1), 0.95)
      if (Math.abs(barWidth - chart.chart.barWidth) < 0.005) return false
      chart.setChart({ ...chart.chart, barWidth })
      return true
    },
    render: (ctx, left, top, _style, object: ChartObject) => renderHandle(key, ctx, left, top, object, control),
  })
  return control
}
