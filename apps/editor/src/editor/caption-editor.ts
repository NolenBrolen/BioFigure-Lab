import { IText, util, type Canvas, type Point, type TPointerEvent } from 'fabric'

import { captionOf, cardCaptionText, type IconCard } from './icon-card'
import { runsOfBox, sameRuns, type ScriptRun } from './script-text'

const LOOK = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'underline', 'linethrough', 'fill', 'textBackgroundColor', 'textAlign', 'lineHeight', 'charSpacing'] as const

export function hitsCaption(card: IconCard, point: Point): boolean {
  const caption = cardCaptionText(card)
  if (!caption) return false
  const local = util.transformPoint(point, util.invertTransform(caption.calcTransformMatrix()))
  return Math.abs(local.x) <= caption.width / 2 + 2 && Math.abs(local.y) <= caption.height / 2 + 2
}

function hideCaption(card: IconCard, hidden: boolean): void {
  const caption = cardCaptionText(card)
  if (!caption) return
  if (hidden) Object.assign(caption, { render: () => undefined })
  else delete (caption as Partial<Pick<IText, 'render'>>).render
  card.set('dirty', true)
}

export class CaptionEditor {
  private editing: { card: IconCard; box: IText } | undefined
  private readonly canvas: Canvas
  private readonly onType: (card: IconCard, text: string, runs: ScriptRun[] | undefined) => IconCard | undefined
  private readonly onFinish: () => void

  constructor(canvas: Canvas, onType: (card: IconCard, text: string, runs: ScriptRun[] | undefined) => IconCard | undefined, onFinish: () => void) {
    this.canvas = canvas
    this.onType = onType
    this.onFinish = onFinish
  }

  get card(): IconCard | undefined {
    return this.editing?.card
  }

  start(card: IconCard, e?: TPointerEvent): void {
    this.finish()
    const caption = cardCaptionText(card)
    if (!caption) return
    const box = new IText(caption.text, {
      originX: 'center',
      originY: 'center',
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
    this.editing = { card, box }
    this.follow(card)
    this.canvas.insertAt(this.canvas.getObjects().indexOf(card) + 1, box)
    box.on('changed', () => {
      if (this.editing) this.onType(this.editing.card, box.text, runsOfBox(box))
    })
    box.on('editing:exited', () => this.finish())
    this.canvas.setActiveObject(box)
    box.enterEditing(e)
    box.selectionStart = box.text.length
    box.selectionEnd = box.text.length
    box._updateTextarea()
    this.canvas.requestRenderAll()
  }

  follow(card: IconCard): void {
    const editing = this.editing
    if (!editing) return
    editing.card = card
    const { box } = editing
    const caption = cardCaptionText(card)
    if (caption) {
      hideCaption(card, true)
      box.set({ ...Object.fromEntries(LOOK.map((prop) => [prop, caption.get(prop)])), styles: structuredClone(caption.styles), angle: card.getTotalAngle() })
      box.setPositionByOrigin(util.transformPoint(caption.getRelativeCenterPoint(), card.calcTransformMatrix()), 'center', 'center')
    }
    const { text } = captionOf(card)
    if (box.text !== text) {
      box.set({ text })
      if (box.hiddenTextarea) {
        box.hiddenTextarea.value = text
        box.selectionStart = box.selectionEnd = text.length
        box._updateTextarea()
      }
    }
    box.initDimensions()
    box.setCoords()
    this.canvas.requestRenderAll()
  }

  finish(): void {
    const editing = this.editing
    if (!editing) return
    this.editing = undefined
    const { box } = editing
    let { card } = editing
    if (box.isEditing) box.exitEditing()
    const runs = runsOfBox(box)
    if (!sameRuns(runs, captionOf(card).runs)) card = this.onType(card, box.text, runs) ?? card
    hideCaption(card, false)
    this.onFinish()
    // Fabric is still busy with the text box (it ends typing while handling a click), so it goes once Fabric is done.
    setTimeout(() => {
      const reselect = this.canvas.getActiveObject() === box
      this.canvas.remove(box)
      if (reselect && this.canvas.getObjects().includes(card)) this.canvas.setActiveObject(card)
      this.canvas.requestRenderAll()
      this.onFinish()
    })
  }
}
