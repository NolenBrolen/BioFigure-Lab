import { Ellipse, FabricObject, IText, Path, Point, Rect, Textbox, util, type Canvas, type TOriginX, type TOriginY, type TPointerEvent, type Transform } from 'fabric'

import { BRACKETS, DOUBLE_BRACKETS, cornerPoints, doubleBracketArm, type ShapeKind } from '@biofigure-lab/ui/lib/arrow-geometry'

export type TextFit = 'grow' | 'wrap' | 'shrink'
export const DEFAULT_TEXT_FIT: TextFit = 'grow'

/** Room between the text and the inner box's edges, in page pixels. */
export const SHAPE_TEXT_PADDING = 6
/** "Shrink text" never draws text smaller than this (6 pt), in page pixels. */
export const MIN_SHAPE_FONT_SIZE = (6 * 96) / 72

export type TextShape = Exclude<ShapeKind, 'line' | 'membrane'>

/**
 * Shapes whose text sits outside them, past the bracket's point or beside the
 * pie (on the right, or on the left when the shape is mirrored), centered on
 * its height. Their text never wraps or shrinks, and never makes the shape
 * bigger. "Bracket" in the helpers below means any of these.
 */
export const OUTSIDE_TEXT: ReadonlySet<ShapeKind> = new Set<ShapeKind>([...[...BRACKETS].filter((kind) => !DOUBLE_BRACKETS.has(kind)), 'pie'])
/** Room between such a shape's side and its text, in page pixels. */
export const OUTSIDE_TEXT_GAP = 16

const isOutside = (object: FabricObject) => OUTSIDE_TEXT.has((object as WithText).shapeKind ?? 'rectangle')
const isDouble = (object: FabricObject) => DOUBLE_BRACKETS.has((object as WithText).shapeKind ?? 'rectangle')

export type TextSide = 'left' | 'right' | 'top' | 'bottom'
const SIDE_ALIGN: Record<TextSide, 'left' | 'right' | 'center'> = { left: 'right', right: 'left', top: 'center', bottom: 'center' }

export const textSideOf = (object: FabricObject): TextSide => (object as WithText).textSide ?? (object.flipX ? 'left' : 'right')

function outsideBox(object: FabricObject, textWidth: number, textHeight: number, side = textSideOf(object)): InnerBox {
  const size = sizeOf(object)
  const away = side === 'left' || side === 'top' ? -1 : 1
  const across = side === 'left' || side === 'right'
  const x = across ? away * (size.width / 2 + OUTSIDE_TEXT_GAP + textWidth / 2) : 0
  const y = across ? 0 : away * (size.height / 2 + OUTSIDE_TEXT_GAP + textHeight / 2)
  return { x, y, width: textWidth, height: textHeight }
}

export const lookFor = (object: FabricObject, look: ShapeLabel): ShapeLabel => {
  if (!isOutside(object)) return look
  const side = (object as WithText).textSide
  return { ...look, textAlign: side ? SIDE_ALIGN[side] : 'left' }
}

const INNER: Record<TextShape, { x: number; y: number; middle: number; center?: number }> = {
  rectangle: { x: 1, y: 1, middle: 0.5 },
  rounded: { x: 0.92, y: 0.96, middle: 0.5 },
  ellipse: { x: 0.71, y: 0.71, middle: 0.5 },
  circle: { x: 0.71, y: 0.71, middle: 0.5 },
  pill: { x: 0.8, y: 0.86, middle: 0.5 },
  cell: { x: 0.66, y: 0.66, middle: 0.5 },
  triangle: { x: 0.5, y: 0.45, middle: 0.72 },
  'right-triangle': { x: 0.41, y: 0.41, middle: 0.71, center: 0.29 },
  diamond: { x: 0.5, y: 0.5, middle: 0.5 },
  trapezoid: { x: 0.62, y: 0.9, middle: 0.5 },
  parallelogram: { x: 0.55, y: 0.8, middle: 0.5 },
  pentagon: { x: 0.7, y: 0.6, middle: 0.56 },
  polygon: { x: 0.82, y: 0.56, middle: 0.5 },
  octagon: { x: 0.7, y: 0.7, middle: 0.5 },
  star: { x: 0.4, y: 0.34, middle: 0.53 },
  pie: { x: 1, y: 1, middle: 0.5 },
  slice: { x: 0.6, y: 0.6, middle: 0.66, center: 0.34 },
  callout: { x: 1, y: 0.75, middle: 0.375 },
  bracket: { x: 1, y: 1, middle: 0.5 },
  brace: { x: 1, y: 1, middle: 0.5 },
  'double-bracket': { x: 0.84, y: 1, middle: 0.5 },
  'double-brace': { x: 0.84, y: 1, middle: 0.5 },
}

/** The box text sits in: its middle, measured from the shape's middle, and its size. All in page pixels. */
export type InnerBox = { x: number; y: number; width: number; height: number }

export function innerBox(shape: TextShape, width: number, height: number): InnerBox {
  const share = INNER[shape]
  return {
    x: ((share.center ?? 0.5) - 0.5) * width,
    y: (share.middle - 0.5) * height,
    width: Math.max(1, width * share.x - 2 * SHAPE_TEXT_PADDING),
    height: Math.max(1, height * share.y - 2 * SHAPE_TEXT_PADDING),
  }
}

/** How tall a shape must be for text this tall to fit in its inner box. */
export function heightForText(shape: TextShape, textHeight: number): number {
  return (textHeight + 2 * SHAPE_TEXT_PADDING) / INNER[shape].y
}

/** How wide a shape must be for a line this wide to fit in its inner box (with a pixel to spare, so it doesn't wrap). */
export function widthForText(shape: TextShape, textWidth: number): number {
  return (textWidth + 2 * SHAPE_TEXT_PADDING) / INNER[shape].x + 1
}

export type Laid = { width: number; height: number; lines?: { width: number; height: number }[] }

export type Measure = (width: number) => Laid

const SLANTED: ReadonlySet<ShapeKind> = new Set<ShapeKind>(['triangle', 'diamond', 'star', 'pentagon', 'polygon'])

function room(points: { x: number; y: number }[], x: number, y: number): number {
  let inside = false
  let nearest = Infinity
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length] ?? a
    if (a.y === b.y || y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y)) return
    const at = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
    nearest = Math.min(nearest, Math.abs(at - x))
    if (a.y > y !== b.y > y && at > x) inside = !inside
  })
  return inside ? nearest : 0
}

export function fitsOutline(shape: TextShape, width: number, height: number, text: Laid, scale: number): boolean {
  const points = cornerPoints(shape, width, height)
  if (!points) return true
  let top = INNER[shape].middle * height - (text.height * scale) / 2
  const end = top + text.height * scale
  if (top < SHAPE_TEXT_PADDING - 0.01 || end > height - SHAPE_TEXT_PADDING + 0.01) return false
  return (text.lines ?? [text]).every((line) => {
    const bottom = Math.min(end, top + line.height * scale)
    const heights = [top, bottom, ...points.map((point) => point.y).filter((y) => y > top && y < bottom)]
    top = bottom
    const need = (line.width * scale) / 2 + SHAPE_TEXT_PADDING
    return line.width === 0 || heights.every((y) => room(points, width / 2, y) >= need - 0.01)
  })
}

function smallestFitting(from: number, fits: (value: number) => boolean): number {
  if (fits(from)) return from
  let [low, high] = [from, Math.max(1, from * 2)]
  for (let step = 0; step < 16 && !fits(high); step++) [low, high] = [high, high * 2]
  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2
    if (fits(middle)) high = middle
    else low = middle
  }
  return high
}

export type Fitted = { width: number; height: number; scale: number }

/**
 * The size a shape takes for its text, starting from the size it's asked to
 * have (`size`), which fitting never makes smaller.
 * - `grow`: wide enough for the longest line and tall enough for all lines.
 * - `wrap`: as wide as asked; the lines wrap and the shape gets taller.
 * - `shrink`: as big as asked; the text is drawn smaller to fit without
 *   wrapping, down to `smallest` (a share of its own size). Only then do the
 *   lines wrap, at that size, and the shape gets taller if they need it.
 * In shapes with slanted sides each line must also fit inside the outline:
 * `grow`, and `shrink` once at its smallest, make the shape bigger in the
 * proportions it has (wrapped text then wraps to the new width), `wrap` taller.
 * With `keep: 'height'` the height is being set by hand (dragging a top or
 * bottom handle), so wrapped lines make the shape wider instead of taller.
 * `growLimit` is how wide `grow` may make the shape before its lines wrap
 * (and it gets taller instead), once the text has been given a width.
 */
export function fitText(shape: TextShape, fit: TextFit, measure: Measure, size: { width: number; height: number }, smallest: number, keep?: 'height', growLimit?: number): Fitted {
  const line = measure(Infinity)
  const slanted = SLANTED.has(shape)
  const evenly = (scale: number): Fitted => {
    const asked = size
    const times = smallestFitting(1, (k) => fitsOutline(shape, asked.width * k, asked.height * k, measure(wrapWidth(shape, asked.width * k, scale)), scale))
    return { width: asked.width * times, height: asked.height * times, scale }
  }
  if (fit === 'grow') {
    const unwrapped = widthForText(shape, line.width)
    const widest = Math.max(size.width, growLimit ?? Infinity)
    const grown = { width: Math.max(size.width, unwrapped), height: Math.max(size.height, heightForText(shape, line.height)) }
    if (slanted) {
      if (growLimit !== undefined) return evenly(1)
      const asked = size
      const times = smallestFitting(1, (k) => asked.width * k >= unwrapped - 0.01 && fitsOutline(shape, asked.width * k, asked.height * k, line, 1))
      return { width: asked.width * times, height: asked.height * times, scale: 1 }
    }
    if (grown.width <= widest + 0.01) return { ...grown, scale: 1 }
    size = { width: widest, height: size.height }
  }
  let scale = 1
  if (fit === 'shrink') {
    const inner = innerBox(shape, size.width, size.height)
    scale = Math.min(1, inner.width / line.width, inner.height / line.height)
    if (scale >= smallest) return { ...size, scale }
    scale = Math.min(1, smallest)
    if (slanted) return evenly(scale)
  }
  const asked = size.height
  const heightAt = (width: number) => {
    const laid = measure(wrapWidth(shape, width, scale))
    return slanted ? smallestFitting(asked, (height) => fitsOutline(shape, width, height, laid, scale)) : heightForText(shape, laid.height * scale)
  }
  if (keep === 'height' && heightAt(size.width) > size.height + 0.01) {
    const widest = Math.max(size.width, widthForText(shape, line.width * scale))
    if (heightAt(widest) > size.height + 0.01) return { width: widest, height: heightAt(widest), scale }
    let [low, high] = [size.width, widest]
    for (let step = 0; step < 14; step++) {
      const middle = (low + high) / 2
      if (heightAt(middle) <= size.height + 0.01) high = middle
      else low = middle
    }
    return { width: high, height: size.height, scale }
  }
  return { width: size.width, height: Math.max(size.height, heightAt(size.width)), scale }
}

const wrapWidth = (shape: TextShape, width: number, scale: number) => innerBox(shape, width, 0).width / scale + 1

export type ShapeLabel = { text: string; styles: Textbox['styles'] } & Record<(typeof LABEL_PROPS)[number], unknown>

const LABEL_PROPS = ['fontFamily', 'fontWeight', 'baseWeight', 'fontStyle', 'fontSize', 'underline', 'linethrough', 'fill', 'textBackgroundColor', 'textAlign', 'lineHeight', 'charSpacing'] as const

type WithText = FabricObject & { label?: ShapeLabel; textSide?: TextSide; textFit?: TextFit; growLimit?: number; shapeKind?: ShapeKind; editingLabel?: boolean }

const TEXT_SHAPES: ReadonlySet<ShapeKind> = new Set(Object.keys(INNER) as TextShape[])

export function textShapeOf(object: FabricObject): TextShape | undefined {
  if (object instanceof Rect) return 'rectangle'
  if (object instanceof Ellipse) return 'ellipse'
  const kind = (object as WithText).shapeKind
  return object instanceof Path && kind && TEXT_SHAPES.has(kind) ? (kind as TextShape) : undefined
}

export const labelOf = (object: FabricObject): ShapeLabel | undefined => (object as WithText).label
export const textFitOf = (object: FabricObject): TextFit => (object as WithText).textFit ?? DEFAULT_TEXT_FIT
const growLimitOf = (object: FabricObject): number | undefined => (object as WithText).growLimit

const sizeOf = (object: FabricObject) => ({ width: object.width * object.scaleX, height: object.height * object.scaleY })

const drawn = new WeakMap<FabricObject, { label: ShapeLabel; box: Textbox; key: string; scale: number; inner: InnerBox }>()

const newBox = (label: ShapeLabel) =>
  new Textbox(label.text, { ...Object.fromEntries(LABEL_PROPS.flatMap((prop) => (label[prop] === undefined ? [] : [[prop, label[prop]]]))), styles: structuredClone(label.styles), originX: 'center', originY: 'center', left: 0, top: 0 })

export function labelBox(object: FabricObject): Textbox | undefined {
  return layout(object)?.box
}

function layout(object: FabricObject) {
  const shape = textShapeOf(object)
  const label = labelOf(object)
  if (!shape || !label || label.text === '') return undefined
  const { width, height } = sizeOf(object)
  const fit = textFitOf(object)
  const key = `${width}/${height}/${fit}/${object.flipX}/${object.flipY}/${textSideOf(object)}`
  let entry = drawn.get(object)
  if (entry?.label !== label) {
    entry = { label, box: newBox(label), key: '', scale: 1, inner: innerBox(shape, width, height) }
    drawn.set(object, entry)
  }
  if (entry.key !== key && OUTSIDE_TEXT.has(shape)) {
    measure(entry.box, measure(entry.box, Infinity).width + 1)
    Object.assign(entry, { key, scale: 1, inner: outsideBox(object, entry.box.width, entry.box.height) })
  }
  if (entry.key !== key) {
    const inner = innerBox(shape, width, height)
    if (object.flipY && SLANTED.has(shape)) inner.y = -inner.y
    const box = entry.box
    const { scale } = fitText(shape, fit, (w) => measure(box, w), { width, height }, smallestScale(box), undefined, growLimitOf(object))
    measure(box, wrapWidth(shape, width, scale))
    Object.assign(entry, { key, scale, inner })
  }
  return entry
}

function measure(box: Textbox, width: number): Laid {
  const asked = Number.isFinite(width) ? width : 1e5
  box.splitByGrapheme = false
  box.set({ width: asked })
  box.initDimensions()
  // Fabric widens the box for a word longer than a line: then lines break between letters, as icon captions do.
  if (box.width > asked + 0.01) {
    box.splitByGrapheme = true
    box.set({ width: asked })
    box.initDimensions()
  }
  const lines = box.textLines.map((_, i) => ({ width: box.getLineWidth(i), height: box.getHeightOfLine(i) }))
  return { width: Number.isFinite(width) ? box.width : box.calcTextWidth(), height: box.height, lines }
}

const TEXT_HIT_MARGIN = 3

export function labelCorners(object: FabricObject): Point[] | undefined {
  const entry = layout(object)
  if (!entry) return undefined
  const half = { x: (entry.box.calcTextWidth() * entry.scale) / 2 + TEXT_HIT_MARGIN, y: (entry.box.height * entry.scale) / 2 + TEXT_HIT_MARGIN }
  return cornersAround(object, entry.inner, half)
}

function cornersAround(object: FabricObject, middle: { x: number; y: number }, half: { x: number; y: number }): Point[] {
  const toShape = new Point((object.flipX ? -1 : 1) / object.scaleX, (object.flipY ? -1 : 1) / object.scaleY)
  const matrix = object.calcTransformMatrix()
  const signs: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  return signs.map(([sx, sy]) => util.transformPoint(new Point(middle.x + sx * half.x, middle.y + sy * half.y).multiply(toShape), matrix))
}

const DOUBLE_TEXT_GAP = 10

const EMPTY_AREA_EMS = 4.5

export function bracketTextArea(object: FabricObject): { corners: Point[]; empty: boolean; fontSize: number } | undefined {
  if (!isOutside(object) && !isDouble(object)) return undefined
  const { fontSize, lineHeight } = emptyLine(object)
  const corners = labelCorners(object)
  if (corners) return { corners, empty: false, fontSize }
  const { width, height } = sizeOf(object)
  const box = isOutside(object)
    ? outsideBox(object, fontSize * EMPTY_AREA_EMS, lineHeight)
    : { x: 0, y: 0, width: Math.max(1, Math.min(fontSize * EMPTY_AREA_EMS, width - 2 * doubleBracketArm(width, height) - 2 * (DOUBLE_TEXT_GAP + TEXT_HIT_MARGIN))), height: Math.min(lineHeight, height) }
  return { corners: cornersAround(object, box, { x: box.width / 2 + TEXT_HIT_MARGIN, y: box.height / 2 + TEXT_HIT_MARGIN }), empty: true, fontSize }
}

function emptyLine(object: FabricObject): { fontSize: number; lineHeight: number } {
  const label = labelOf(object)
  const fontSize = typeof label?.fontSize === 'number' ? label.fontSize : 16
  return { fontSize, lineHeight: fontSize * (typeof label?.lineHeight === 'number' ? label.lineHeight : 1.16) }
}

const SIDES: readonly TextSide[] = ['top', 'right', 'bottom', 'left']

export function pieTextAreas(object: FabricObject): { side: TextSide; corners: Point[] }[] {
  if ((object as WithText).shapeKind !== 'pie') return []
  const { fontSize, lineHeight } = emptyLine(object)
  return SIDES.map((side) => {
    const box = outsideBox(object, fontSize * EMPTY_AREA_EMS, lineHeight, side)
    return { side, corners: cornersAround(object, box, { x: box.width / 2 + TEXT_HIT_MARGIN, y: box.height / 2 + TEXT_HIT_MARGIN }) }
  })
}

export const pieSideAt = (object: FabricObject, point: Point): TextSide | undefined => pieTextAreas(object).find((area) => inside(area.corners, point))?.side

export function hitsBracketTextArea(object: FabricObject, point: Point): boolean {
  if (!labelOf(object)?.text && pieSideAt(object, point)) return true
  const area = bracketTextArea(object)
  return area !== undefined && inside(area.corners, point)
}

/**
 * Whether a point on the page lands on one of a double bracket's brackets
 * (within `margin` page pixels), not the room between them, so whatever sits
 * between them can still be clicked. False for other shapes.
 */
export function hitsDoubleBracketArms(object: FabricObject, point: Point, margin: number): boolean {
  if (!isDouble(object)) return false
  const { width, height } = sizeOf(object)
  const local = util.transformPoint(point, util.invertTransform(object.calcTransformMatrix()))
  const x = Math.abs(local.x * object.scaleX)
  const y = Math.abs(local.y * object.scaleY)
  return y <= height / 2 + margin && x <= width / 2 + margin && x >= width / 2 - doubleBracketArm(width, height) - margin
}

export function hitsLabel(object: FabricObject, point: Point): boolean {
  const corners = labelCorners(object)
  return corners !== undefined && inside(corners, point)
}

function inside(corners: Point[], point: Point): boolean {
  const nexts = [...corners.slice(1), ...corners.slice(0, 1)]
  const sides = nexts.map((next, i) => {
    const corner = corners[i] ?? next
    return Math.sign((next.x - corner.x) * (point.y - corner.y) - (next.y - corner.y) * (point.x - corner.x))
  })
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0)
}

const smallestScale = (box: Textbox) => Math.min(1, MIN_SHAPE_FONT_SIZE / box.fontSize)

function drawLabel(object: WithText, ctx: CanvasRenderingContext2D): void {
  if (object.editingLabel) return
  const entry = layout(object)
  if (!entry) return
  ctx.save()
  ctx.scale((object.flipX ? -1 : 1) / object.scaleX, (object.flipY ? -1 : 1) / object.scaleY)
  ctx.translate(entry.inner.x, entry.inner.y)
  ctx.scale(entry.scale, entry.scale)
  entry.box._render(ctx)
  ctx.restore()
}

function labelSvg(object: WithText): string | undefined {
  const entry = layout(object)
  if (!entry) return undefined
  const fx = (object.flipX ? -1 : 1) / object.scaleX
  const fy = (object.flipY ? -1 : 1) / object.scaleY
  return `<g transform="scale(${fx} ${fy}) translate(${entry.inner.x} ${entry.inner.y}) scale(${entry.scale})">\n${entry.box.toSVG()}</g>\n`
}

const FABRIC_OWN = Symbol.for('biofigure-lab:shape-text:fabric-own')
type Patched = { [FABRIC_OWN]?: { render: Rect['_render']; toSVG: Rect['_toSVG']; shouldCache: Rect['shouldCache'] } }

function addTextToShapes(): void {
  for (const Kind of [Rect, Ellipse, Path]) {
    const proto = Kind.prototype as typeof Kind.prototype & Patched
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the shape as `this`
    const own = (proto[FABRIC_OWN] ??= { render: proto._render, toSVG: proto._toSVG, shouldCache: proto.shouldCache })
    const render = own.render
    Kind.prototype._render = function (this: WithText, ctx: CanvasRenderingContext2D) {
      render.call(this, ctx)
      drawLabel(this, ctx)
    }
    const toSVG = own.toSVG
    Kind.prototype._toSVG = function (this: WithText) {
      const markup = toSVG.call(this)
      const text = labelSvg(this)
      return text ? [...markup, text] : markup
    }
    const shouldCache = own.shouldCache
    // Fabric draws a shape into a picture of its own box first; text beside a bracket lies outside that box, so a bracket with text is drawn straight onto the page.
    Kind.prototype.shouldCache = function (this: WithText) {
      if (!isOutside(this) || !this.label?.text) return shouldCache.call(this)
      this.ownCaching = false
      return false
    }
  }
}
addTextToShapes()

type Anchor = { x: TOriginX; y: TOriginY }
const TOP_MIDDLE: Anchor = { x: 'center', y: 'top' }

/**
 * Make a shape as big as its text needs (see `fitText`), never smaller than
 * it is, keeping the middle of its top edge in place. Returns whether it changed.
 */
export function growToFit(object: FabricObject, keep?: 'height'): boolean {
  const label = labelOf(object)
  return label !== undefined && label.text !== '' && fitShape(object, newBox(label), sizeOf(object), keep) !== undefined
}

/**
 * While a handle is being dragged: the shape fits itself around its text on
 * every step, instead of only when the handle is let go. Dragging the top or
 * bottom handle sets the height, so wrapped text makes the shape wider rather
 * than taller. Returns whether the shape changed.
 */
export function fitWhileResizing(object: FabricObject, transform: Transform): boolean {
  const label = labelOf(object)
  if (!label || label.text === '' || !textShapeOf(object) || isOutside(object)) return false
  const { corner, original, originX, originY } = transform
  const vertical = corner === 'mt' || corner === 'mb'
  const sideways = corner === 'ml' || corner === 'mr'
  const now = sizeOf(object)
  const asked = { width: vertical ? object.width * original.scaleX : now.width, height: sideways ? object.height * original.scaleY : now.height }
  const anchor: Anchor = { x: vertical ? 'center' : originX, y: sideways ? 'top' : originY }
  if (!vertical && growLimitOf(object) !== undefined) (object as WithText).growLimit = asked.width
  return fitShape(object, newBox(label), asked, vertical ? 'height' : undefined, anchor) !== undefined
}

function fitShape(object: FabricObject, box: Textbox, atLeast: { width: number; height: number }, keep?: 'height', anchor = TOP_MIDDLE): number | undefined {
  const fitted = fitTo(object, box, atLeast, keep)
  if (!fitted) return undefined
  return setSize(object, fitted.width, fitted.height, anchor) ? fitted.scale : undefined
}

function fitTo(object: FabricObject, box: Textbox, size: { width: number; height: number }, keep?: 'height'): Fitted | undefined {
  const shape = textShapeOf(object)
  if (!shape || OUTSIDE_TEXT.has(shape)) return undefined
  return fitText(shape, textFitOf(object), (width) => measure(box, width), size, smallestScale(box), keep, growLimitOf(object))
}

function setSize(object: FabricObject, width: number, height: number, anchor: Anchor): boolean {
  if ((object as WithText).shapeKind === 'circle') width = height = Math.max(width, height)
  const now = sizeOf(object)
  if (object.width <= 0 || object.height <= 0 || (Math.abs(width - now.width) < 0.01 && Math.abs(height - now.height) < 0.01)) return false
  const point = object.getPointByOrigin(anchor.x, anchor.y)
  object.set({ scaleX: width / object.width, scaleY: height / object.height })
  object.setPositionByOrigin(point, anchor.x, anchor.y)
  object.setCoords()
  object.set('dirty', true)
  return true
}

export function changeTextFit(object: FabricObject, fit: TextFit, box?: Textbox): void {
  const shape = object as WithText
  const label = labelOf(object)
  const text = box ?? (label && label.text !== '' ? newBox(label) : undefined)
  if (text) {
    const scale = fitTo(object, text, sizeOf(object))?.scale ?? 1
    if (scale < 1) scaleTextSize(text, scale)
    if (!box) shape.label = { text: text.text, ...labelLook(text) }
  }
  const width = sizeOf(object).width
  shape.textFit = fit
  shape.growLimit = fit === 'grow' && text && widthForText(textShapeOf(object) ?? 'rectangle', measure(text, Infinity).width) > width + 0.5 ? width : undefined
  object.set('dirty', true)
}

export function changeTextSide(object: FabricObject, side: TextSide, box?: Textbox): void {
  const shape = object as WithText
  shape.textSide = side
  box?.set({ textAlign: SIDE_ALIGN[side] })
  if (!box && shape.label) shape.label = { ...shape.label, textAlign: SIDE_ALIGN[side] }
  object.set('dirty', true)
}

export function labelText(object: FabricObject): IText | undefined {
  const label = labelOf(object)
  // A Textbox is an IText; Fabric's typings only disagree about `this` in its event handlers.
  return textShapeOf(object) && label && label.text !== '' ? (newBox(label) as unknown as IText) : undefined
}

export const textOfLabel = (label: ShapeLabel): IText => newBox(label) as unknown as IText

export const labelFromText = (text: IText): ShapeLabel => ({ text: '', ...labelLook(text) })

export const labelScale = (object: FabricObject): number => drawn.get(object)?.scale ?? 1

export function restyleLabel(object: FabricObject, change: (text: IText) => void, look?: ShapeLabel): boolean {
  const label = labelOf(object) ?? (look && lookFor(object, look))
  const text = textShapeOf(object) && label ? textOfLabel(label) : undefined
  if (!text) return false
  change(text)
  ;(object as WithText).label = { text: text.text, ...labelLook(text) }
  growToFit(object)
  object.set('dirty', true)
  return true
}

function scaleTextSize(text: Textbox, scale: number): void {
  text.set({ fontSize: text.fontSize * scale })
  for (const line of Object.values(text.styles)) {
    for (const char of Object.values(line)) {
      if (char.fontSize !== undefined) char.fontSize *= scale
      if (char.deltaY !== undefined) char.deltaY *= scale
    }
  }
  text.set('dirty', true)
}

export function startingLabel(look: IText): ShapeLabel {
  return { text: '', ...labelLook(look), textAlign: 'center' }
}

function labelLook(text: Pick<IText, 'styles' | 'get'>): Omit<ShapeLabel, 'text'> {
  return { styles: structuredClone(text.styles), ...(Object.fromEntries(LABEL_PROPS.map((prop) => [prop, text.get(prop)])) as Record<(typeof LABEL_PROPS)[number], unknown>) }
}

export const isShapeTextBox = (object: FabricObject): boolean => (object as FabricObject & { shapeTextBox?: boolean }).shapeTextBox === true

export class ShapeTextEditor {
  private editing: { shape: FabricObject; box: Textbox; startSize: { width: number; height: number } } | undefined
  private readonly canvas: Canvas
  private readonly onResize: () => void
  private readonly onFinish: () => void
  private readonly onScale: () => void

  constructor(canvas: Canvas, onResize: () => void, onFinish: () => void, onScale: () => void = () => {}) {
    this.canvas = canvas
    this.onResize = onResize
    this.onFinish = onFinish
    this.onScale = onScale
  }

  get shape(): FabricObject | undefined {
    return this.editing?.shape
  }

  start(shape: FabricObject, look: ShapeLabel, e?: TPointerEvent): Textbox {
    this.finish()
    const label = labelOf(shape) ?? lookFor(shape, look)
    const box = newBox(label)
    box.set({ originX: 'center', originY: 'center', hasControls: false, lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, borderDashArray: [3, 3], excludeFromExport: true })
    Object.assign(box, { shapeTextBox: true })
    this.editing = { shape, box, startSize: sizeOf(shape) }
    ;(shape as WithText).editingLabel = true
    shape.set('dirty', true)
    this.canvas.insertAt(this.canvas.getObjects().indexOf(shape) + 1, box)
    this.refit()
    box.on('changed', () => this.refit())
    box.on('editing:exited', () => this.finish())
    this.canvas.setActiveObject(box)
    box.enterEditing(e)
    if (e) {
      const at = label.text === '' ? 0 : box.getSelectionStartFromPointer(e)
      box.selectionStart = at
      box.selectionEnd = at
      box._updateTextarea()
    }
    this.canvas.requestRenderAll()
    return box
  }

  refit(): void {
    const editing = this.editing
    const kind = editing && textShapeOf(editing.shape)
    if (!editing || !kind) return
    const { shape, box } = editing
    if (OUTSIDE_TEXT.has(kind)) return this.refitOutside(shape, box)
    if (fitShape(shape, box, editing.startSize) !== undefined) this.onResize()
    const size = sizeOf(shape)
    const inner = innerBox(kind, size.width, size.height)
    const scale = fitTo(shape, box, size)?.scale ?? 1
    measure(box, wrapWidth(kind, size.width, scale))
    const flip = new Point(shape.flipX ? -1 : 1, shape.flipY ? -1 : 1)
    const middle = shape.getCenterPoint().add(new Point(inner.x, inner.y).multiply(flip).rotate(util.degreesToRadians(shape.getTotalAngle())))
    const rescaled = Math.abs(box.scaleX - scale) > 1e-6
    box.set({ left: middle.x, top: middle.y, angle: shape.getTotalAngle(), scaleX: scale, scaleY: scale })
    box.setCoords()
    this.canvas.requestRenderAll()
    if (rescaled) this.onScale()
  }

  private refitOutside(shape: FabricObject, box: Textbox): void {
    measure(box, Math.max(measure(box, Infinity).width + 1, box.fontSize * EMPTY_AREA_EMS))
    const inner = outsideBox(shape, box.width, box.height)
    const middle = shape.getCenterPoint().add(new Point(inner.x, inner.y).rotate(util.degreesToRadians(shape.getTotalAngle())))
    box.set({ left: middle.x, top: middle.y, angle: shape.getTotalAngle(), scaleX: 1, scaleY: 1 })
    box.setCoords()
    this.canvas.requestRenderAll()
  }

  setFit(fit: TextFit): void {
    const editing = this.editing
    if (!editing) return
    changeTextFit(editing.shape, fit, editing.box)
    this.resized()
  }

  setSide(side: TextSide): void {
    const editing = this.editing
    if (!editing) return
    changeTextSide(editing.shape, side, editing.box)
    this.refit()
  }

  keepDrawnSize(): void {
    const box = this.editing?.box
    if (!box || box.scaleX >= 1) return
    scaleTextSize(box, box.scaleX)
    box.set({ scaleX: 1, scaleY: 1 })
  }

  resized(): void {
    if (!this.editing) return
    this.editing.startSize = sizeOf(this.editing.shape)
    this.refit()
  }

  get drawnScale(): number {
    return this.editing?.box.scaleX ?? 1
  }

  finish(): void {
    const editing = this.editing
    if (!editing) return
    this.editing = undefined
    const { shape, box } = editing
    if (box.isEditing) box.exitEditing()
    const text = box.text
    // Without text the shape still keeps the look, for when text is typed again.
    ;(shape as WithText).label = { text, ...labelLook(box) }
    ;(shape as WithText).editingLabel = false
    shape.set('dirty', true)
    growToFit(shape)
    shape.setCoords()
    this.onFinish()
    // Fabric is still busy with the text box (it ends typing while handling a click), so it goes once Fabric is done.
    setTimeout(() => {
      const reselect = this.canvas.getActiveObject() === box
      this.canvas.remove(box)
      if (reselect && this.canvas.getObjects().includes(shape)) this.canvas.setActiveObject(shape)
      this.canvas.requestRenderAll()
      this.onFinish()
    })
  }
}
