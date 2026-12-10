import { Point as FabricPoint, util, type Canvas } from 'fabric'

import type { Picture } from './picture'
import { centerAfterCrop, dragHandle, handleAt, moveRect, resizeCursor, toPictureDelta, wholePicture, type Handle, type Placement, type Point, type Rect } from './uploads/crop-math'

const MIN_SCREEN_PX = 8
const GRAB_PX = 9
const BAR = { thick: 4, corner: 20, edge: 24, outline: 2 }
const VEIL = 'rgba(255, 255, 255, 0.55)'

export type CropEnd = (result: 'done' | 'cancel') => void

type Saved = { rect: Rect; center: Point; cornerRadius: number; controls: boolean; borders: boolean; lockX: boolean; lockY: boolean }

export class PictureCrop {
  readonly picture: Picture
  private readonly canvas: Canvas
  private readonly changed: () => void
  private readonly saved: Saved
  private box: Rect
  private readonly end: CropEnd
  private drag: { handle: Handle | 'move'; from: Point; box: Rect } | undefined
  private readonly stop = new AbortController()
  private finished = false

  constructor(picture: Picture, canvas: Canvas, changed: () => void, end: CropEnd) {
    this.picture = picture
    this.canvas = canvas
    this.changed = changed
    const rect = this.shown()
    this.saved = { rect, center: this.center(), cornerRadius: picture.cornerRadius ?? 0, controls: picture.hasControls, borders: picture.hasBorders, lockX: picture.lockMovementX, lockY: picture.lockMovementY }
    this.box = rect
    this.end = end
    this.resume()
    this.listen()
    canvas.requestRenderAll()
  }

  private size() {
    return { w: this.picture.naturalWidth, h: this.picture.naturalHeight }
  }

  private shown(): Rect {
    const { cropX, cropY, width, height } = this.picture
    return { x: cropX, y: cropY, w: width, h: height }
  }

  private center(): Point {
    const { x, y } = this.picture.getCenterPoint()
    return { x, y }
  }

  private placement(): Placement {
    const { scaleX, scaleY, flipX, flipY, angle } = this.picture
    return { center: this.center(), angle, scaleX, scaleY, flipX, flipY }
  }

  private showRect(next: Rect): void {
    const picture = this.picture
    const center = centerAfterCrop(this.placement(), this.shown(), next)
    picture.set({ cropX: next.x, cropY: next.y, width: next.w, height: next.h, dirty: true })
    picture.setPositionByOrigin(new FabricPoint(center.x, center.y), 'center', 'center')
    picture.setCoords()
  }

  private screenPoint(point: Point): Point {
    const matrix = util.multiplyTransformMatrices(this.canvas.viewportTransform, this.picture.calcTransformMatrix())
    const { x, y } = util.transformPoint(new FabricPoint(point.x - this.picture.width / 2, point.y - this.picture.height / 2), matrix)
    return { x, y }
  }

  private pixelAt(scene: Point): Point {
    const inverse = util.invertTransform(this.picture.calcTransformMatrix())
    const { x, y } = util.transformPoint(new FabricPoint(scene.x, scene.y), inverse)
    return { x: x + this.picture.width / 2, y: y + this.picture.height / 2 }
  }

  private tolerance(pixels: number): Point {
    const zoom = this.canvas.getZoom()
    return { x: pixels / (zoom * this.picture.scaleX), y: pixels / (zoom * this.picture.scaleY) }
  }

  private listen(): void {
    const { signal } = this.stop
    const wrapper = this.canvas.wrapperEl
    const block = (event: Event) => event.stopPropagation()
    for (const type of ['mousedown', 'mouseup', 'mousemove', 'touchstart', 'dblclick', 'contextmenu', 'click'] as const) wrapper.addEventListener(type, block, { capture: true, signal })
    wrapper.addEventListener('pointermove', (event) => this.hover(event), { capture: true, signal })
    window.addEventListener(
      'pointerdown',
      (event) => {
        const target = event.target instanceof Element ? event.target : null
        if (target?.closest('[data-crop-bar]')) return
        if (!wrapper.contains(target) || event.button !== 0) {
          if (event.button === 0 && !target?.closest('[role="dialog"]')) this.finish('done')
          return
        }
        event.stopPropagation()
        event.preventDefault()
        this.press(event)
      },
      { capture: true, signal },
    )
    window.addEventListener('pointermove', (event) => this.move(event), { signal })
    window.addEventListener('pointerup', () => (this.drag = undefined), { signal })
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') this.finish('cancel')
        else if (event.key === 'Enter') this.finish('done')
        else if (event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]')) return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { capture: true, signal },
    )
  }

  private scene(event: PointerEvent): Point {
    const { x, y } = this.canvas.getScenePoint(event)
    return { x, y }
  }

  private press(event: PointerEvent): void {
    const scene = this.scene(event)
    const at = this.pixelAt(scene)
    const handle = handleAt(at, this.box, this.tolerance(GRAB_PX))
    if (handle) {
      this.drag = { handle, from: scene, box: this.box }
      return
    }
    const { w, h } = this.size()
    if (at.x < 0 || at.y < 0 || at.x > w || at.y > h) this.finish('done')
  }

  private move(event: PointerEvent): void {
    const drag = this.drag
    if (!drag) return
    const scene = this.scene(event)
    const delta = toPictureDelta({ x: scene.x - drag.from.x, y: scene.y - drag.from.y }, this.placement())
    const bounds = this.size()
    const least = this.tolerance(MIN_SCREEN_PX)
    const min = { w: least.x, h: least.y }
    this.box = drag.handle === 'move' ? moveRect(drag.box, delta, bounds) : dragHandle(drag.box, drag.handle, delta, bounds, min, event.shiftKey)
    this.canvas.requestRenderAll()
  }

  private hover(event: PointerEvent): void {
    const handle = this.drag?.handle ?? handleAt(this.pixelAt(this.scene(event)), this.box, this.tolerance(GRAB_PX))
    const { angle, flipX, flipY } = this.picture
    this.canvas.upperCanvasEl.style.cursor = !handle ? 'default' : handle === 'move' ? 'move' : resizeCursor(handle, angle, flipX, flipY)
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    ctx.transform(...this.canvas.viewportTransform)
    this.picture.render(ctx)
    ctx.restore()
    const { w, h } = this.size()
    const corner = (x: number, y: number) => this.screenPoint({ x, y })
    const outer = [corner(0, 0), corner(w, 0), corner(w, h), corner(0, h)]
    const { x, y, w: bw, h: bh } = this.box
    const inner = [corner(x, y), corner(x + bw, y), corner(x + bw, y + bh), corner(x, y + bh)]
    const polygon = (points: Point[]) => {
      const first = points.at(0)
      if (first) ctx.moveTo(first.x, first.y)
      for (const point of points.slice(1)) ctx.lineTo(point.x, point.y)
      ctx.closePath()
    }
    ctx.save()
    ctx.beginPath()
    polygon(outer)
    polygon(inner)
    ctx.fillStyle = VEIL
    ctx.fill('evenodd')
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const t of [1 / 3, 2 / 3]) {
      const [top, bottom] = [corner(x + bw * t, y), corner(x + bw * t, y + bh)]
      const [left, right] = [corner(x, y + bh * t), corner(x + bw, y + bh * t)]
      ctx.moveTo(top.x, top.y)
      ctx.lineTo(bottom.x, bottom.y)
      ctx.moveTo(left.x, left.y)
      ctx.lineTo(right.x, right.y)
    }
    ctx.stroke()
    const origin = corner(0, 0)
    const [ex, ey] = [corner(1, 0), corner(0, 1)]
    const axes = { ux: ex.x - origin.x, uy: ex.y - origin.y, vx: ey.x - origin.x, vy: ey.y - origin.y }
    const length = (a: number, b: number) => Math.hypot(a, b) || 1
    const [lx, ly] = [length(axes.ux, axes.uy), length(axes.vx, axes.vy)]
    const unit = { ux: axes.ux / lx, uy: axes.uy / lx, vx: axes.vx / ly, vy: axes.vy / ly }
    const bar = (at: Point, sx: number, sy: number, along: 'x' | 'y', size: number, centered: boolean) => {
      ctx.save()
      ctx.transform(unit.ux, unit.uy, unit.vx, unit.vy, at.x, at.y)
      const thick = BAR.thick
      const rect =
        along === 'x'
          ? { x: centered ? -size / 2 : Math.min(-thick * sx, (size - thick) * sx), y: Math.min(-thick * sy, 0), w: size, h: thick }
          : { x: Math.min(-thick * sx, 0), y: centered ? -size / 2 : Math.min(-thick * sy, (size - thick) * sy), w: thick, h: size }
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(rect.x - BAR.outline, rect.y - BAR.outline, rect.w + 2 * BAR.outline, rect.h + 2 * BAR.outline)
      ctx.fillStyle = '#000000'
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
      ctx.restore()
    }
    for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]] as const) {
      bar(corner(cx, cy), sx, sy, 'x', BAR.corner, false)
      bar(corner(cx, cy), sx, sy, 'y', BAR.corner, false)
    }
    bar(corner(x + bw / 2, y), 1, 1, 'x', BAR.edge, true)
    bar(corner(x + bw / 2, y + bh), 1, -1, 'x', BAR.edge, true)
    bar(corner(x, y + bh / 2), 1, 1, 'y', BAR.edge, true)
    bar(corner(x + bw, y + bh / 2), -1, 1, 'y', BAR.edge, true)
    ctx.restore()
  }

  get rect(): Rect {
    return this.box
  }

  resume(): void {
    this.showRect(wholePicture(this.size()))
    this.picture.set({ cornerRadius: 0, hasControls: false, hasBorders: false, lockMovementX: true, lockMovementY: true })
  }

  suspend(): void {
    this.restore()
  }

  restore(): void {
    const picture = this.picture
    const { rect, center, cornerRadius, controls, borders, lockX, lockY } = this.saved
    picture.set({ cropX: rect.x, cropY: rect.y, width: rect.w, height: rect.h, cornerRadius, hasControls: controls, hasBorders: borders, lockMovementX: lockX, lockMovementY: lockY, dirty: true })
    picture.setPositionByOrigin(new FabricPoint(center.x, center.y), 'center', 'center')
    picture.setCoords()
  }

  get changedBox(): boolean {
    const [a, b] = [this.box, this.saved.rect]
    return Math.abs(a.x - b.x) > 1e-6 || Math.abs(a.y - b.y) > 1e-6 || Math.abs(a.w - b.w) > 1e-6 || Math.abs(a.h - b.h) > 1e-6
  }

  private finish(result: 'done' | 'cancel'): void {
    if (this.finished) return
    this.end(result)
  }

  close(): void {
    this.finished = true
    this.stop.abort()
    this.canvas.upperCanvasEl.style.cursor = ''
    this.changed()
  }

  applyBox(): void {
    const picture = this.picture
    this.restore()
    const radius = this.saved.cornerRadius
    this.showRect(this.box)
    picture.set({ cornerRadius: radius })
    picture.setCoords()
  }
}
