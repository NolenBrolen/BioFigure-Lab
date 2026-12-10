import { FabricText, IText, Point, util, type Canvas, type FabricObject, type TPointerEvent } from 'fabric'

import { AbstractBlock, abstractSettingsOf } from './abstract-block'
import { ComparisonBlock, comparisonSettingsOf } from './comparison-block'
import { DEFAULT_FONT, fontStack } from './fonts'
import { GridBlock } from './grid-block'
import { LegendBlock, legendMarks } from './legend-block'
import { PanelBlock, bodyOf, settingsOf, sizeOf } from './panel-block'
import { PathwayBlock, pathwaySettingsOf } from './pathway-block'
import { SCALE_UNITS, ScaleBar, scaleBarMarks, scaleLabel, type ScaleBarSettings, type ScaleUnit } from './scale-bar'
import { SequenceBlock, sequenceSettingsOf, type SequencePlan } from './sequence-block'
import { measureText, type Mark } from './well-plate'

export type TextSpot = {
  key: string
  value: string
  center: Point
  width: number
  height: number
  fontSize: number
  fontWeight: string | number
  fontStyle: IText['fontStyle']
  hide: (hidden: boolean) => void
}

type Plan = (sequence: SequenceBlock) => SequencePlan

const keyOf = (part: FabricObject): string | undefined => (part as FabricObject & { textKey?: string }).textKey
const nameOf = (part: FabricObject): string | undefined => (part as FabricObject & { name?: string }).name

function hidePart(group: FabricObject, part: FabricObject | undefined, hidden: boolean): void {
  if (!part) return
  if (hidden) Object.assign(part, { render: () => undefined })
  else delete (part as Partial<Pick<FabricObject, 'render'>>).render
  group.set('dirty', true)
}

const onPage = (group: FabricObject, part: FabricObject) => util.transformPoint(part.getRelativeCenterPoint(), group.calcTransformMatrix())

function partSpot(group: FabricObject, part: FabricText, center: Point, key: string, value: string, drawn: () => FabricObject | undefined): TextSpot {
  return {
    key,
    value,
    center,
    width: part.width,
    height: part.height,
    fontSize: part.fontSize,
    fontWeight: part.fontWeight,
    fontStyle: part.fontStyle,
    hide: (hidden) => hidePart(group, drawn(), hidden),
  }
}

function laidOutSpot(group: PanelBlock | SequenceBlock, part: FabricText, key: string, value: string, at: { x: number; y: number } = { x: 0, y: 0 }): TextSpot {
  const center = new Point(at.x + part.left + part.width / 2, at.y + part.top + part.height / 2)
  return partSpot(group, part, center, key, value, () => group.getObjects().find((each) => each instanceof FabricText && onPage(group, each).distanceFrom(center) < 3))
}

function markSpot(object: FabricObject, mark: Extract<Mark, { kind: 'text' }>, key: string, value: string, hide: (hidden: boolean) => void): TextSpot {
  const width = Math.max(measureText(mark.text, mark.size, mark.weight), mark.size)
  const corner = object.getPointByOrigin('left', 'top')
  const x = mark.anchor === 'middle' ? mark.x : mark.x + width / 2
  return { key, value, center: new Point(corner.x + x * object.scaleX, corner.y + mark.y * object.scaleY), width, height: mark.size * 1.25, fontSize: mark.size, fontWeight: mark.weight, fontStyle: 'normal', hide }
}

function sequenceValue(block: SequenceBlock, key: string): string {
  const [kind, index] = key.split(':')
  const i = Number(index ?? 0)
  if (block instanceof AbstractBlock) {
    const settings = abstractSettingsOf(block)
    return kind === 'title' ? settings.title : ((kind === 'heading' ? settings.headings : settings.captions).at(i) ?? '')
  }
  if (block instanceof PathwayBlock && (kind === 'role' || kind === 'verb')) {
    const settings = pathwaySettingsOf(block)
    return (kind === 'role' ? settings.roles : settings.verbs).at(i) ?? ''
  }
  const settings = sequenceSettingsOf(block)
  return kind === 'title' ? (settings.title ?? '') : (settings.labels.at(i) ?? '')
}

export function blockTextSpots(object: FabricObject, plan: Plan): TextSpot[] {
  if (object instanceof ScaleBar) {
    const mark = scaleBarMarks(object.scaleBar).marks.find((each) => each.kind === 'text')
    const hide = (hidden: boolean) => {
      object.textHidden = hidden
      object.set('dirty', true)
    }
    return mark?.kind === 'text' ? [markSpot(object, mark, 'length', scaleLabel(object.scaleBar), hide)] : []
  }
  if (object instanceof LegendBlock) {
    const settings = object.legend
    const words = legendMarks(settings).marks.filter((each) => each.kind === 'text')
    const header = settings.look === 'boxed' && settings.title.trim() ? 1 : 0
    return words.flatMap((mark, i) => {
      const hide = (hidden: boolean) => {
        object.hiddenText = hidden ? i : undefined
        object.set('dirty', true)
      }
      if (i < header) return [markSpot(object, mark, 'title', settings.title, hide)]
      const row = settings.rows.at(i - header)
      return row ? [markSpot(object, mark, `row:${row.id}`, row.label, hide)] : []
    })
  }
  if (object instanceof PanelBlock) {
    const settings = settingsOf(object)
    if (object instanceof GridBlock || !settings.titleShown || !settings.title.trim()) return []
    const part = object.lookParts(settings, sizeOf(object)).find((each): each is FabricText => each instanceof FabricText)
    return part ? [laidOutSpot(object, part, 'title', settings.title, bodyOf(object))] : []
  }
  if (object instanceof ComparisonBlock) {
    const part = object.getObjects().find((each): each is FabricText => each instanceof FabricText && nameOf(each) === 'Arrow label')
    return part ? [partSpot(object, part, onPage(object, part), 'arrow', comparisonSettingsOf(object).arrowLabel, () => part)] : []
  }
  if (object instanceof SequenceBlock) {
    const texts = plan(object).parts.filter((part): part is FabricText => part instanceof FabricText)
    return texts.flatMap((part) => {
      const key = keyOf(part)
      return key !== undefined ? [laidOutSpot(object, part, key, sequenceValue(object, key))] : []
    })
  }
  return []
}

export function onSpot(spot: TextSpot, point: { x: number; y: number }, slack = 3): boolean {
  return Math.abs(point.x - spot.center.x) <= spot.width / 2 + slack && Math.abs(point.y - spot.center.y) <= spot.height / 2 + slack
}

export function parseScaleText(text: string): Partial<ScaleBarSettings> | undefined {
  const match = /^\s*(\d+(?:[.,]\d+)?|[.,]\d+)\s*(\S*)\s*$/.exec(text)
  if (!match) return undefined
  const length = Number(match[1]?.replace(',', '.'))
  const typed = (match[2] ?? '').toLowerCase().replace(/^[uμµ]m$/, 'µm')
  const unit: ScaleUnit | undefined = SCALE_UNITS.find((each) => each === typed)
  if (!(length > 0) || (typed && !unit)) return undefined
  return { length, ...(unit && { unit }) }
}

export class BlockTextEditor {
  private editing: { owner: FabricObject; spot: TextSpot; box: IText } | undefined
  private readonly canvas: Canvas
  private readonly onApply: (owner: FabricObject, key: string, value: string) => void

  constructor(canvas: Canvas, onApply: (owner: FabricObject, key: string, value: string) => void) {
    this.canvas = canvas
    this.onApply = onApply
  }

  get owner(): FabricObject | undefined {
    return this.editing?.owner
  }

  start(owner: FabricObject, spot: TextSpot, e?: TPointerEvent): void {
    this.finish()
    const box = new IText(spot.value, {
      left: spot.center.x,
      top: spot.center.y,
      originX: 'center',
      originY: 'center',
      fontFamily: fontStack(DEFAULT_FONT),
      fontSize: spot.fontSize,
      fontWeight: spot.fontWeight,
      fontStyle: spot.fontStyle,
      fill: '#18181b',
      backgroundColor: '#ffffff',
      padding: 4,
      textAlign: 'center',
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
    const fabricKeyDown = box.onKeyDown.bind(box)
    box.onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault()
        event.stopPropagation()
        return this.finish()
      }
      fabricKeyDown(event)
    }
    box.on('editing:exited', () => this.finish())
    this.editing = { owner, spot, box }
    spot.hide(true)
    this.canvas.add(box)
    this.canvas.setActiveObject(box)
    box.enterEditing(e)
    box.selectAll()
    box._updateTextarea()
    this.canvas.requestRenderAll()
  }

  finish(keep = true): void {
    const editing = this.editing
    if (!editing) return
    this.editing = undefined
    const { owner, spot, box } = editing
    if (box.isEditing) box.exitEditing()
    spot.hide(false)
    const value = box.text.replace(/\s*\n\s*/g, ' ')
    if (keep && value !== spot.value) this.onApply(owner, spot.key, value)
    // Fabric is still busy with the text box (it ends typing while handling a click), so it goes once Fabric is done.
    setTimeout(() => {
      const reselect = this.canvas.getActiveObject() === box
      this.canvas.remove(box)
      if (reselect && this.canvas.getObjects().includes(owner)) this.canvas.setActiveObject(owner)
      this.canvas.requestRenderAll()
    })
    this.canvas.requestRenderAll()
  }
}
