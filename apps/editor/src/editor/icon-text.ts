import { Group, Point, Textbox, loadSVGFromString, util, type Canvas, type FabricObject, type TPointerEvent } from 'fabric'

import { DEFAULT_FONT, fontStack } from './fonts'
import { iconById, type TextSlot } from './icon-library'
import { MAX_LABEL_LINES, limitLines, lineCount } from './label-lines'
import { joinPieces, runsOfBox, runsOfPiece, scriptStyles, wordsOf, type ScriptRun } from './script-text'

export const SLOT_TEXT_COLOR = '#20242a'
const START_SHARE = 0.6
export const MIN_FONT_UNITS = 3.5

type WithSlot = FabricObject & {
  iconId?: unknown
  slotText?: unknown
  slotShown?: unknown
  slotStyles?: unknown
  iconOrigin?: unknown
  editingSlotText?: boolean
}

type Point2 = { x: number; y: number }

export function slotOf(object: FabricObject): TextSlot | undefined {
  const id = (object as WithSlot).iconId
  return object instanceof Group && typeof id === 'string' ? iconById(id)?.textSlot : undefined
}

export const DEFAULT_SLOT_TEXT = 'Label'

export function startSlotText(object: FabricObject, iconId: string | undefined): void {
  const slot = iconId ? iconById(iconId)?.textSlot : undefined
  if (slot) Object.assign(object, { slotText: slot.defaultText ?? DEFAULT_SLOT_TEXT, slotShown: true })
}

export function slotInfo(object: FabricObject): { text: string; shown: boolean; runs?: ScriptRun[] } | undefined {
  if (!slotOf(object)) return undefined
  const { slotText, slotShown, slotStyles } = object as WithSlot
  const runs = Array.isArray(slotStyles) && slotStyles.length > 0 ? (slotStyles as ScriptRun[]) : undefined
  return { text: typeof slotText === 'string' ? slotText : '', shown: slotShown !== false, ...(runs ? { runs } : {}) }
}

export function setSlotText(icon: FabricObject, text: string, runs: readonly ScriptRun[] | undefined): void {
  Object.assign(icon, { slotText: text })
  if (runs?.length) Object.assign(icon, { slotStyles: [...runs] })
  else delete (icon as WithSlot).slotStyles
}

const isPoint = (value: unknown): value is Point2 =>
  typeof value === 'object' && value !== null && Number.isFinite((value as Point2).x) && Number.isFinite((value as Point2).y)

export function noteIconOrigin(group: FabricObject, iconId: string | undefined): void {
  const target = group as WithSlot
  if (!iconId || !iconById(iconId)) {
    delete target.iconOrigin
    return
  }
  const { x, y } = group.getCenterPoint()
  target.iconOrigin = { x, y }
}

export const needsIconOrigin = (object: FabricObject): boolean => slotOf(object) !== undefined && !isPoint((object as WithSlot).iconOrigin)

export async function iconOriginFromSvg(svg: string): Promise<Point2> {
  const { objects, options } = await loadSVGFromString(svg)
  const group = util.groupSVGElements(objects.filter((object): object is FabricObject => object !== null), options)
  const { x, y } = group.getCenterPoint()
  return { x, y }
}

export function setIconOrigin(object: FabricObject, origin: Point2): void {
  ;(object as WithSlot).iconOrigin = origin
}

export function slotInGroup(object: FabricObject): { x: number; y: number; width: number; height: number } | undefined {
  const slot = slotOf(object)
  const origin = (object as WithSlot).iconOrigin
  if (!slot || !isPoint(origin)) return undefined
  return { x: slot.x + slot.width / 2 - origin.x, y: slot.y + slot.height / 2 - origin.y, width: slot.width, height: slot.height }
}

export function hasSlotText(object: FabricObject): boolean {
  const info = slotInfo(object)
  return info !== undefined && info.text.trim() !== '' && info.shown && slotInGroup(object) !== undefined
}

type Drawn = {
  key: string
  box: Textbox
  width: number
  height: number
  x: number
  y: number
  overflows: boolean
}

const drawn = new WeakMap<FabricObject, Drawn>()

export function refreshSlotText(object: FabricObject): void {
  drawn.delete(object)
  object.set('dirty', true)
}

const textOptions = { fontFamily: fontStack(DEFAULT_FONT), fontWeight: 400, fill: SLOT_TEXT_COLOR, textAlign: 'center', lineHeight: 1.16, originX: 'center', originY: 'center', left: 0, top: 0 } as const

export function fitInto(box: Textbox, width: number, height: number, smallest: number, runs?: readonly ScriptRun[]): { overflows: boolean } {
  const split = joinPieces(wordsOf(box.text, runs), '\n')
  const words = new Textbox(box.text.trim().split(/\s+/).join('\n'), { ...textOptions, width: 1e5, fontSize: height * START_SHARE })
  const start = Math.max(smallest, height * START_SHARE)
  const shrink = (wordsMustFit: boolean) => {
    let size = start
    for (;;) {
      box.set({ fontSize: size, width, styles: scriptStyles(box.text, runs, size) })
      box.initDimensions()
      words.set({ fontSize: size, styles: scriptStyles(words.text, runsOfPiece(split), size) })
      words.initDimensions()
      if ((box.height <= height && (!wordsMustFit || words.calcTextWidth() <= width)) || size <= smallest) return
      size = Math.max(smallest, size * 0.92)
    }
  }
  box.splitByGrapheme = false
  shrink(true)
  // (Fabric then breaks every word that way, so this is only done when a word would not fit otherwise).
  if (words.calcTextWidth() > width) {
    box.splitByGrapheme = true
    shrink(false)
  }
  return { overflows: box.height > height + 0.01 || (!box.splitByGrapheme && words.calcTextWidth() > width + 0.01) }
}

function layout(object: FabricObject): Drawn | undefined {
  if (!hasSlotText(object)) return undefined
  const slot = slotInGroup(object)
  const info = slotInfo(object)
  if (!slot || !info) return undefined
  const scaleX = Math.abs(object.scaleX) || 1
  const scaleY = Math.abs(object.scaleY) || 1
  const width = slot.width * scaleX
  const height = slot.height * scaleY
  const key = `${info.text}/${width}/${height}/${JSON.stringify(info.runs ?? [])}`
  const found = drawn.get(object)
  if (found?.key === key) return found
  const smallest = MIN_FONT_UNITS * Math.min(scaleX, scaleY)
  const box = new Textbox(info.text, { ...textOptions, width, fontSize: height * START_SHARE })
  const { overflows } = fitInto(box, width, height, smallest, info.runs)
  const entry: Drawn = { key, box, width, height, x: slot.x, y: slot.y, overflows }
  drawn.set(object, entry)
  return entry
}

const counterScale = (object: FabricObject) => ({ x: (object.flipX ? -1 : 1) / (object.scaleX || 1), y: (object.flipY ? -1 : 1) / (object.scaleY || 1) })

export function slotSkew(object: FabricObject): number {
  const skew = slotOf(object)?.skewY
  return typeof skew === 'number' && Number.isFinite(skew) && Math.abs(skew) < 80 ? skew : 0
}

function drawSlotText(object: FabricObject, ctx: CanvasRenderingContext2D): void {
  if ((object as WithSlot).editingSlotText) return
  const entry = layout(object)
  if (!entry) return
  const back = counterScale(object)
  ctx.save()
  ctx.translate(entry.x, entry.y)
  const skew = slotSkew(object)
  if (skew) ctx.transform(1, Math.tan((skew * Math.PI) / 180), 0, 1, 0, 0)
  ctx.scale(back.x, back.y)
  ctx.beginPath()
  ctx.rect(-entry.width / 2, -entry.height / 2, entry.width, entry.height)
  ctx.clip()
  entry.box._render(ctx)
  ctx.restore()
}

let clipCount = 0

function slotTextSvg(object: FabricObject): string | undefined {
  const entry = layout(object)
  if (!entry) return undefined
  const back = counterScale(object)
  const clip = entry.overflows ? `clip-path="url(#icon-slot-clip-${++clipCount})" ` : ''
  const clipDef = entry.overflows ? `<clipPath id="icon-slot-clip-${clipCount}"><rect x="${-entry.width / 2}" y="${-entry.height / 2}" width="${entry.width}" height="${entry.height}"/></clipPath>\n` : ''
  const skew = slotSkew(object)
  const slant = skew ? ` skewY(${skew})` : ''
  return `<g transform="translate(${entry.x} ${entry.y})${slant} scale(${back.x} ${back.y})">\n${clipDef}<g ${clip}>\n${entry.box.toSVG()}</g>\n</g>\n`
}

const FABRIC_OWN = Symbol.for('biofigure-lab:icon-text:fabric-own')
type Patched = { [FABRIC_OWN]?: { drawObject: Group['drawObject']; toSVG: Group['_toSVG'] } }

function addTextToIcons(): void {
  const proto = Group.prototype as typeof Group.prototype & Patched
  // eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the group as `this`
  const own = (proto[FABRIC_OWN] ??= { drawObject: proto.drawObject, toSVG: proto._toSVG })
  const drawObject = own.drawObject
  Group.prototype.drawObject = function (this: Group, ctx, forClipping, context) {
    drawObject.call(this, ctx, forClipping, context)
    if (!forClipping) drawSlotText(this, ctx)
  }
  const toSVG = own.toSVG
  Group.prototype._toSVG = function (this: Group, reviver) {
    const markup = toSVG.call(this, reviver)
    const text = slotTextSvg(this)
    if (!text) return markup
    return [...markup.slice(0, -1), text, ...markup.slice(-1)]
  }
}
addTextToIcons()

export function hitsSlot(object: FabricObject, point: Point): boolean {
  const slot = slotInGroup(object)
  if (!slot) return false
  const local = util.transformPoint(point, util.invertTransform(object.calcTransformMatrix()))
  const dy = local.y - slot.y - Math.tan((slotSkew(object) * Math.PI) / 180) * (local.x - slot.x)
  return Math.abs(local.x - slot.x) <= slot.width / 2 && Math.abs(dy) <= slot.height / 2
}

export class IconTextEditor {
  private editing: { icon: FabricObject; box: Textbox; width: number; height: number; smallest: number } | undefined
  private readonly canvas: Canvas
  private readonly onChange: () => void
  private readonly onFinish: () => void

  constructor(canvas: Canvas, onChange: () => void, onFinish: () => void) {
    this.canvas = canvas
    this.onChange = onChange
    this.onFinish = onFinish
  }

  get icon(): FabricObject | undefined {
    return this.editing?.icon
  }

  start(icon: FabricObject, e?: TPointerEvent): Textbox | undefined {
    this.finish()
    const slot = slotInGroup(icon)
    const info = slotInfo(icon)
    if (!slot || !info) return undefined
    const scaleX = Math.abs(icon.scaleX) || 1
    const scaleY = Math.abs(icon.scaleY) || 1
    const width = slot.width * scaleX
    const height = slot.height * scaleY
    const middle = util.transformPoint(new Point(slot.x, slot.y), icon.calcTransformMatrix())
    const box = new Textbox(info.text, {
      ...textOptions,
      styles: scriptStyles(info.text, info.runs, height * START_SHARE),
      width,
      fontSize: height * START_SHARE,
      left: middle.x,
      top: middle.y,
      angle: icon.getTotalAngle(),
      skewY: slotSkew(icon),
      hasControls: false,
      lockMovementX: true,
      lockMovementY: true,
      lockScalingX: true,
      lockScalingY: true,
      lockRotation: true,
      borderDashArray: [3, 3],
      excludeFromExport: true,
    })
    Object.assign(box, { shapeTextBox: true })
    this.editing = { icon, box, width, height, smallest: MIN_FONT_UNITS * Math.min(scaleX, scaleY) }
    Object.assign(icon, { slotShown: true, editingSlotText: true })
    icon.set('dirty', true)
    this.refit()
    this.canvas.insertAt(this.canvas.getObjects().indexOf(icon) + 1, box)
    let before = box.text
    box.on('changed', () => {
      if (lineCount(box.text) > MAX_LABEL_LINES) {
        const entered = lineCount(box.text) === lineCount(before) + 1 && box.text.length === before.length + 1
        const caret = Math.max(0, (box.selectionStart ?? 0) - (entered ? 1 : 0))
        box.set({ text: entered ? before : limitLines(box.text) })
        box.initDimensions()
        box.selectionStart = box.selectionEnd = Math.min(caret, box.text.length)
        box._updateTextarea()
        if (box.hiddenTextarea) box.hiddenTextarea.value = box.text
      }
      before = box.text
      setSlotText(icon, box.text, runsOfBox(box))
      this.refit()
      this.onChange()
    })
    box.on('editing:exited', () => this.finish())
    this.canvas.setActiveObject(box)
    box.enterEditing(e)
    const at = info.text.length
    box.selectionStart = at
    box.selectionEnd = at
    box._updateTextarea()
    this.canvas.requestRenderAll()
    this.onChange()
    return box
  }

  private refit(): void {
    const editing = this.editing
    if (!editing) return
    const { box, width, height, smallest } = editing
    fitInto(box, width, height, smallest, runsOfBox(box))
    box.setCoords()
    this.canvas.requestRenderAll()
  }

  finish(): void {
    const editing = this.editing
    if (!editing) return
    this.editing = undefined
    const { icon, box } = editing
    if (box.isEditing) box.exitEditing()
    setSlotText(icon, box.text, runsOfBox(box))
    Object.assign(icon, { slotShown: true, editingSlotText: false })
    refreshSlotText(icon)
    this.onFinish()
    // Fabric is still busy with the text box (it ends typing while handling a click), so it goes once Fabric is done.
    setTimeout(() => {
      const reselect = this.canvas.getActiveObject() === box
      this.canvas.remove(box)
      if (reselect && this.canvas.getObjects().includes(icon)) this.canvas.setActiveObject(icon)
      this.canvas.requestRenderAll()
      this.onFinish()
    })
  }
}
