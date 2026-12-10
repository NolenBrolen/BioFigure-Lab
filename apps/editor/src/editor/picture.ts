import { t } from '@biofigure-lab/i18n'
import { FabricImage, classRegistry } from 'fabric'

import { exportedPicture, isPictureLoading, pictureElement } from './uploads/picture-cache'
import { inlineSvg, maxCorner } from './uploads/picture-logic'
import type { UploadType } from './uploads/types'

let placements = 0
const nextPrefix = () => `up${++placements}_`

const escape = (text: string | number) => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

type PictureOptions = Record<string, unknown>

export class Picture extends FabricImage {
  static type = 'Picture'
  static cacheProperties = [...FabricImage.cacheProperties, 'cornerRadius']

  declare uploadId: string
  declare uploadType: UploadType
  declare naturalWidth: number
  declare naturalHeight: number
  declare cornerRadius?: number

  constructor(element: HTMLImageElement | undefined, options: PictureOptions) {
    super(element as HTMLImageElement, options)
  }

  private shimmerQueued = false

  showElement(element: HTMLImageElement): void {
    this._element = element
    this._originalElement = element
    this.markDirty()
  }

  markDirty(): void {
    this.dirty = true
    for (let group = this.group; group; group = group.group) group.dirty = true
  }

  get hasPicture(): boolean {
    return (this._element as HTMLImageElement | undefined) !== undefined
  }

  getOriginalSize(): { width: number; height: number } {
    return this.naturalWidth > 0 && this.naturalHeight > 0 ? { width: this.naturalWidth, height: this.naturalHeight } : super.getOriginalSize()
  }

  hasCrop(): boolean {
    return !!this.cropX || !!this.cropY || this.width < this.naturalWidth - 0.01 || this.height < this.naturalHeight - 0.01
  }

  roundness(): number {
    const scale = this.getObjectScaling()
    return Math.min(Math.max(0, this.cornerRadius ?? 0), maxCorner({ width: this.width * scale.x, height: this.height * scale.y }))
  }

  _render(ctx: CanvasRenderingContext2D): void {
    const radius = this.roundness()
    if (radius <= 0) return this.draw(ctx)
    const scale = this.getObjectScaling()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(-this.width / 2, -this.height / 2, this.width, this.height, { x: radius / scale.x, y: radius / scale.y })
    ctx.clip()
    this.draw(ctx)
    ctx.restore()
  }

  private draw(ctx: CanvasRenderingContext2D): void {
    if (this.hasPicture) super._render(ctx)
    else this.drawMissing(ctx)
  }

  _renderFill(ctx: CanvasRenderingContext2D): void {
    const element = this._element as HTMLImageElement | undefined
    if (!element || !(this.naturalWidth > 0 && this.naturalHeight > 0)) return
    const kx = (element.naturalWidth || element.width) / this.naturalWidth
    const ky = (element.naturalHeight || element.height) / this.naturalHeight
    const x = Math.max(0, this.cropX)
    const y = Math.max(0, this.cropY)
    const w = Math.min(this.width, this.naturalWidth - x)
    const h = Math.min(this.height, this.naturalHeight - y)
    if (!(w > 0 && h > 0)) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(element, x * kx, y * ky, w * kx, h * ky, -this.width / 2, -this.height / 2, w, h)
  }

  private drawMissing(ctx: CanvasRenderingContext2D): void {
    const scale = this.getObjectScaling()
    const width = this.width * scale.x
    const height = this.height * scale.y
    ctx.save()
    ctx.scale(1 / scale.x, 1 / scale.y)
    ctx.fillStyle = '#e4e4e7'
    ctx.fillRect(-width / 2, -height / 2, width, height)
    const loading = isPictureLoading(this.uploadId)
    if (loading) this.drawShimmer(ctx, width, height)
    const side = Math.min(28, width * 0.3, height * 0.3)
    if (side >= 10) {
      const note = width > 130 && height > 60
      const top = note ? -side / 2 - 8 : -side / 2
      ctx.strokeStyle = '#71717a'
      ctx.fillStyle = '#71717a'
      ctx.lineWidth = Math.max(1, side / 14)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const left = -side / 2
      ctx.strokeRect(left, top, side, side)
      ctx.beginPath()
      ctx.moveTo(left + side * 0.12, top + side * 0.8)
      ctx.lineTo(left + side * 0.4, top + side * 0.5)
      ctx.lineTo(left + side * 0.6, top + side * 0.7)
      ctx.lineTo(left + side * 0.72, top + side * 0.58)
      ctx.lineTo(left + side * 0.88, top + side * 0.8)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(left - 3, top + side + 3)
      ctx.lineTo(left + side + 3, top - 3)
      ctx.stroke()
      if (note) {
        ctx.font = '12px Inter, system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(loading ? t('picture.loading', { ns: 'canvas' }) : t('picture.missing', { ns: 'canvas' }), 0, top + side + 8)
      }
    }
    ctx.restore()
  }

  private drawShimmer(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const phase = still ? 0.5 : (Date.now() % 1400) / 1400
    const band = width * 0.35
    const x = -width / 2 - band + (width + band) * phase
    const gradient = ctx.createLinearGradient(x, 0, x + band, 0)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0)')
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.6)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(-width / 2, -height / 2, width, height)
    if (!still && !this.shimmerQueued && typeof requestAnimationFrame === 'function') {
      this.shimmerQueued = true
      requestAnimationFrame(() => {
        this.shimmerQueued = false
        if (!isPictureLoading(this.uploadId)) return
        this.markDirty()
        this.canvas?.requestRenderAll()
      })
    }
  }

  // @ts-expect-error -- Fabric types toObject with generics a subclass can't restate; the result is still its plain object.
  toObject(propertiesToInclude: string[] = []): Record<string, unknown> {
    const data = super.toObject([...propertiesToInclude, 'uploadId', 'uploadType', 'naturalWidth', 'naturalHeight', 'cornerRadius'] as never[]) as unknown as Record<string, unknown>
    return { ...data, src: '' }
  }

  _toSVG(): string[] {
    const x = -this.width / 2
    const y = -this.height / 2
    const scale = this.getObjectScaling()
    const radius = this.roundness()
    const clipId = `picclip${++placements}`
    const round = radius > 0 ? ` rx="${radius / scale.x}" ry="${radius / scale.y}"` : ''
    const clip = `<clipPath id="${clipId}">\n\t<rect x="${x}" y="${y}" width="${this.width}" height="${this.height}"${round} />\n</clipPath>\n`
    const data = exportedPicture(this.uploadId)
    const left = x - this.cropX
    const top = y - this.cropY
    const nested = data?.kind === 'svg' ? inlineSvg(data.svg, nextPrefix(), { x: left, y: top, width: this.naturalWidth, height: this.naturalHeight }) : undefined
    if (nested) return [`${clip}\t<g style="opacity: ${this.opacity}" clip-path="url(#${clipId})">\n`, `\t\t${nested}\n`, '\t</g>\n']
    if (data?.kind === 'raster') {
      return [`${clip}\t<image `, 'COMMON_PARTS', `xlink:href="${escape(data.dataUri)}" x="${left}" y="${top}" width="${this.naturalWidth}" height="${this.naturalHeight}" clip-path="url(#${clipId})"></image>\n`]
    }
    return [clip, `\t<rect x="${x}" y="${y}" width="${this.width}" height="${this.height}" fill="#e4e4e7" clip-path="url(#${clipId})" />\n`]
  }

  static async fromObject(object: PictureOptions): Promise<Picture> {
    const rest = Object.fromEntries(Object.entries(object).filter(([key]) => !['src', 'filters', 'resizeFilter', 'crossOrigin', 'type'].includes(key)))
    const id = typeof rest.uploadId === 'string' ? rest.uploadId : ''
    const element = id ? await pictureElement(id) : undefined
    return new Picture(element, rest)
  }
}
classRegistry.setClass(Picture)
