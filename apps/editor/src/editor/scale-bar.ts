import { tFor } from '@biofigure-lab/i18n'
import { FabricObject, IText, Point, classRegistry, controlsUtils, type FabricObject as FabricObjectType } from 'fabric'

import { DEFAULT_FONT, fontStack, loadFontFace } from './fonts'
import type { XY } from './geometry'
import { drawMark, markObject, marksSvg, measureText, type Mark, type Measure } from './well-plate'

const tc = tFor('canvas')

export type ScaleBarLook = 'plain' | 'plate' | 'ruler'
export type ScaleUnit = 'nm' | 'µm' | 'mm'
export type ScaleLabel = 'above' | 'below' | 'off'

export type ScaleBarSettings = {
  look: ScaleBarLook
  length: number
  unit: ScaleUnit
  scale: number
  label: ScaleLabel
  color: string
  thick: number
  size: number
  midTick: boolean
}

export const SCALE_BAR_LOOKS: readonly { id: ScaleBarLook; name: string }[] = [
  { id: 'plain', get name() { return tc('scaleBarLooks.plain') } },
  { id: 'plate', get name() { return tc('scaleBarLooks.plate') } },
  { id: 'ruler', get name() { return tc('scaleBarLooks.ruler') } },
]
export const SCALE_UNITS: readonly ScaleUnit[] = ['nm', 'µm', 'mm']
export const SCALE_THICK = { min: 1, max: 24 }
export const SCALE_TEXT = { min: 6, max: 48 }
export const BAR_PX = { min: 4, max: 4000 }

export function startScaleBar(look: ScaleBarLook): ScaleBarSettings {
  return { look, length: 10, unit: 'µm', scale: 10, label: 'above', color: '#000000', thick: 4, size: 12, midTick: false }
}

export function scaleLabel(settings: Pick<ScaleBarSettings, 'length' | 'unit'>): string {
  const n = Number(settings.length.toPrecision(3))
  return `${n} ${settings.unit}`
}

export function roundValue(value: number): number {
  if (!(value > 0)) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  let best = power
  for (const step of [1, 2, 5, 10]) if (Math.abs(step * power - value) < Math.abs(best - value)) best = step * power
  return Number(best.toPrecision(3))
}

export const barPx = (settings: Pick<ScaleBarSettings, 'length' | 'scale'>) => Math.min(BAR_PX.max, Math.max(BAR_PX.min, settings.length * settings.scale))

export function fitScaleBar(settings: ScaleBarSettings, change: Partial<ScaleBarSettings>, pageWidth: number): Partial<ScaleBarSettings> {
  if (change.length === undefined && change.scale === undefined) return change
  const { length, scale } = { ...settings, ...change }
  const px = length * scale
  const longest = Math.min(BAR_PX.max, Math.max(BAR_PX.min, pageWidth))
  if (px >= BAR_PX.min && px <= longest) return change
  const wanted = px < BAR_PX.min ? BAR_PX.min : longest
  const inwards = (value: number) => {
    const unit = 10 ** (Math.floor(Math.log10(value)) - 2)
    return Number(((px < BAR_PX.min ? Math.ceil(value / unit - 1e-9) : Math.floor(value / unit + 1e-9)) * unit).toPrecision(3))
  }
  return change.length === undefined ? { ...change, scale: inwards(wanted / length) } : { ...change, length: inwards(wanted / scale) }
}

export function isLightColor(hex: string): boolean {
  const n = parseInt(hex.replace('#', '').slice(0, 6).padEnd(6, '0'), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 150
}

export type HaloText = Extract<Mark, { kind: 'text' }> & { halo: string; haloWidth: number }
export type ScaleMark = Mark | HaloText

const isHalo = (mark: ScaleMark): mark is HaloText => 'halo' in mark

export function scaleBarMarks(settings: ScaleBarSettings, measure: Measure = measureText): { marks: ScaleMark[]; width: number; height: number; bar: { left: number; right: number; middle: number } } {
  const L = barPx(settings)
  const t = settings.thick
  const s = settings.size
  const words = scaleLabel(settings)
  const textW = settings.label === 'off' ? 0 : measure(words, s, 600)
  const gap = Math.max(3, s * 0.3)
  const labelH = settings.label === 'off' ? 0 : s + gap
  const above = settings.label === 'above'
  const label = (x: number, middle: number): Extract<Mark, { kind: 'text' }> => ({ kind: 'text', x, y: middle, text: words, size: s, weight: 600, fill: settings.color, anchor: 'middle' })

  if (settings.look === 'plate') {
    const pad = Math.max(5, s * 0.55)
    const inner = Math.max(L, textW)
    const width = inner + pad * 2
    const height = t + labelH + pad * 2
    const barX = pad + (inner - L) / 2
    const barY = pad + (above ? labelH : 0)
    const light = isLightColor(settings.color)
    const marks: ScaleMark[] = [
      { kind: 'rect', x: 0.5, y: 0.5, w: width - 1, h: height - 1, rx: Math.max(3, s * 0.45), fill: light ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.85)', stroke: light ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)', width: 1, name: 'Plate' },
      { kind: 'rect', x: barX, y: barY, w: L, h: t, rx: Math.min(1, t / 2), fill: settings.color, name: 'Scale bar' },
    ]
    if (settings.label !== 'off') marks.push(label(width / 2, above ? pad + s / 2 : pad + t + gap + s / 2))
    return { marks, width, height, bar: { left: barX, right: barX + L, middle: barY + t / 2 } }
  }

  if (settings.look === 'ruler') {
    const capH = t * 2 + 8
    const capW = Math.max(1.5, t * 0.75)
    const line = Math.max(1.5, t * 0.6)
    const halo = 1
    const width = Math.max(L, textW) + halo * 2
    const barX = (width - L) / 2
    const top = (above ? labelH : 0) + halo
    const middle = top + capH / 2
    const opposite = isLightColor(settings.color) ? '#000000' : '#ffffff'
    const parts = (fill: string, edge?: string): ScaleMark[] => {
      const outline = edge ? { stroke: edge, width: halo * 2 } : {}
      const out: ScaleMark[] = [
        { kind: 'rect', x: barX, y: middle - line / 2, w: L, h: line, rx: 0, fill, ...outline, name: edge ? 'Halo' : 'Scale bar' },
        { kind: 'rect', x: barX, y: top, w: capW, h: capH, rx: 0, fill, ...outline, name: edge ? 'Halo' : 'End cap' },
        { kind: 'rect', x: barX + L - capW, y: top, w: capW, h: capH, rx: 0, fill, ...outline, name: edge ? 'Halo' : 'End cap' },
      ]
      if (settings.midTick) out.push({ kind: 'rect', x: barX + L / 2 - capW / 2, y: middle - capH / 4, w: capW, h: capH / 2, rx: 0, fill, ...outline, name: edge ? 'Halo' : 'Middle tick' })
      return out
    }
    const marks: ScaleMark[] = [...parts(opposite, opposite), ...parts(settings.color)]
    if (settings.label !== 'off') marks.push({ ...label(width / 2, above ? halo + s / 2 : top + capH + gap + s / 2), halo: opposite, haloWidth: Math.max(1.5, s * 0.2) })
    return { marks, width, height: capH + labelH + halo * 2, bar: { left: barX, right: barX + L, middle } }
  }

  const width = Math.max(L, textW)
  const barX = (width - L) / 2
  const barY = above ? labelH : 0
  const marks: ScaleMark[] = [{ kind: 'rect', x: barX, y: barY, w: L, h: t, rx: 0, fill: settings.color, name: 'Scale bar' }]
  if (settings.label !== 'off') marks.push(label(width / 2, above ? s / 2 : t + gap + s / 2))
  return { marks, width, height: t + labelH, bar: { left: barX, right: barX + L, middle: barY + t / 2 } }
}

/** SVG paint as `fill`/`stroke` plus an opacity, which every editor reads (some don't read rgba()). */
const plainPaint = (svg: string) =>
  svg.replace(/(fill|stroke)="rgba\((\d+),(\d+),(\d+),([\d.]+)\)"/g, (_all, what: string, r: string, g: string, b: string, a: string) => `${what}="rgb(${r},${g},${b})" ${what}-opacity="${a}"`)

export function scaleMarksSvg(marks: readonly ScaleMark[], at: XY = { x: 0, y: 0 }): string {
  return plainPaint(
    marks
      .map((mark) => {
        const svg = marksSvg([mark], at)
        return isHalo(mark) ? svg.replace('<text ', `<text stroke="${mark.halo}" stroke-width="${mark.haloWidth}" stroke-linejoin="round" paint-order="stroke" `) : svg
      })
      .join(''),
  )
}

export function scaleBarSvg(settings: ScaleBarSettings): string {
  const measure: Measure = (words, size) => words.length * size * 0.6
  const drawn = scaleBarMarks(settings, measure)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 ${drawn.width + 12} ${drawn.height + 12}" width="100%" height="100%" aria-hidden="true">${scaleMarksSvg(drawn.marks)}</svg>`
}

export class ScaleBar extends FabricObject {
  static type = 'ScaleBar'

  declare scaleBar: ScaleBarSettings
  private barPlace = { left: 0, right: 0, middle: 0 }
  declare textHidden?: boolean

  constructor(options: Record<string, unknown> & { scaleBar: ScaleBarSettings }) {
    super(options as Record<string, unknown>)
    this.scaleBar = { ...options.scaleBar }
    const { width, height, bar } = scaleBarMarks(this.scaleBar)
    this.barPlace = bar
    this.set({ width, height, fill: null, stroke: null, strokeWidth: 0, objectCaching: false, lockRotation: true, lockScalingY: true, lockSkewingX: true, lockSkewingY: true })
    this.setControlsVisibility({ mtr: false, tl: false, tr: false, bl: false, br: false, mt: false, mb: false })
    // Fabric skews with Shift on a side handle; here the ends always change the length, so Shift can free it (BIO-168).
    for (const end of [this.controls.ml, this.controls.mr]) {
      if (!end) continue
      end.actionHandler = controlsUtils.scalingX
      end.getActionName = () => 'scaleX'
      end.cursorStyleHandler = controlsUtils.scaleCursorStyleHandler
    }
    void loadFontFace(DEFAULT_FONT, 600, false).then(() => {
      this.refresh('center')
      this.canvas?.requestRenderAll()
    })
  }

  setScaleBar(change: Partial<ScaleBarSettings>, keep: 'left' | 'center' | 'right' = 'center'): void {
    this.scaleBar = { ...this.scaleBar, ...change }
    this.refresh(keep)
  }

  barPoint(at: 'left' | 'center' | 'right'): XY {
    const { left, right, middle } = this.barPlace
    const x = at === 'left' ? left : at === 'right' ? right : (left + right) / 2
    const corner = this.getPointByOrigin('left', 'top')
    return { x: corner.x + x * this.scaleX, y: corner.y + middle * this.scaleY }
  }

  refresh(keep: 'left' | 'center' | 'right' = 'center', point: XY = this.barPoint(keep)): void {
    const { width, height, bar } = scaleBarMarks(this.scaleBar)
    this.barPlace = bar
    this.set({ width, height, dirty: true })
    const x = keep === 'left' ? bar.left : keep === 'right' ? bar.right : (bar.left + bar.right) / 2
    this.setPositionByOrigin(new Point(point.x - x * this.scaleX, point.y - bar.middle * this.scaleY), 'left', 'top')
    this.setCoords()
  }

  get barBox(): { left: number; right: number; middle: number } {
    return this.barPlace
  }

  _render(ctx: CanvasRenderingContext2D): void {
    const { marks } = scaleBarMarks(this.scaleBar)
    ctx.save()
    ctx.translate(-this.width / 2, -this.height / 2)
    for (const mark of marks) {
      if (mark.kind === 'text' && this.textHidden) continue
      if (isHalo(mark)) {
        ctx.font = `${mark.weight} ${mark.size}px ${fontStack(DEFAULT_FONT)}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'alphabetic'
        ctx.lineJoin = 'round'
        ctx.lineWidth = mark.haloWidth
        ctx.strokeStyle = mark.halo
        ctx.strokeText(mark.text, mark.x, mark.y + mark.size * 0.36)
      }
      drawMark(ctx, mark)
    }
    ctx.restore()
  }

  _toSVG(): string[] {
    const { marks } = scaleBarMarks(this.scaleBar)
    return [`<g opacity="${this.opacity}">\n`, scaleMarksSvg(marks, { x: -this.width / 2, y: -this.height / 2 }), '</g>\n']
  }

  toObject<T extends Omit<Record<string, unknown>, keyof this>, K extends keyof T = never>(propertiesToInclude: K[] = []): Record<string, unknown> {
    return super.toObject([...propertiesToInclude, 'scaleBar'] as K[]) as Record<string, unknown>
  }
}
classRegistry.setClass(ScaleBar)

export function buildScaleBar(look: ScaleBarLook, center: XY): ScaleBar {
  const bar = new ScaleBar({ scaleBar: startScaleBar(look) })
  bar.set({ left: center.x - bar.width / 2, top: center.y - bar.height / 2 })
  bar.setCoords()
  return bar
}

export function bakeScaleBarScale(bar: ScaleBar, originX: 'left' | 'center' | 'right' = 'left', free = false): void {
  const sx = Math.abs(bar.scaleX)
  if (sx === 1 && bar.scaleY === 1) return
  const settings = bar.scaleBar
  const wanted = bar.width * sx - (bar.width - barPx(settings))
  const reach = Math.min(BAR_PX.max, Math.max(BAR_PX.min, wanted)) / settings.scale
  const length = free ? Number(reach.toPrecision(3)) : roundValue(reach)
  const keep = originX === 'right' ? 'right' : originX === 'center' ? 'center' : 'left'
  const edge = bar.getPointByOrigin(originX, 'top')
  const place = bar.barBox
  const pinned = { x: keep === 'left' ? edge.x + place.left : keep === 'right' ? edge.x - (bar.width - place.right) : edge.x, y: edge.y + place.middle }
  bar.set({ scaleX: 1, scaleY: 1 })
  bar.scaleBar = { ...settings, length: barPx({ length, scale: settings.scale }) / settings.scale }
  bar.refresh(keep, pinned)
}

export function detachedScaleBarParts(bar: ScaleBar): FabricObjectType[] {
  const corner = bar.getPointByOrigin('left', 'top')
  return scaleBarMarks(bar.scaleBar).marks.map((mark) => {
    const object = markObject(mark, corner)
    if (isHalo(mark) && object instanceof IText) object.set({ stroke: mark.halo, strokeWidth: mark.haloWidth, strokeLineJoin: 'round', paintFirst: 'stroke' })
    return object
  })
}

export const isScaleBar = (object: FabricObjectType | undefined): object is ScaleBar => object instanceof ScaleBar
