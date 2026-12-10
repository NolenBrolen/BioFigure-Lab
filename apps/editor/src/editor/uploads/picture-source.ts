import type { PictureSource } from './picture-cache'
import type { UploadStore } from '../storage'
import type { UploadUrls } from './upload-urls'

const SVG_DRAW_SIDE = 2048

export function loadImage(url: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(undefined)
    image.src = url
  })
}

export function sizedForScreen(svg: string, natural: { width: number; height: number }): string {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  if (root.localName !== 'svg') return svg
  const scale = Math.max(1, SVG_DRAW_SIDE / Math.max(natural.width, natural.height))
  root.setAttribute('width', String(Math.round(natural.width * scale)))
  root.setAttribute('height', String(Math.round(natural.height * scale)))
  return new XMLSerializer().serializeToString(root)
}

export function createPictureSource(store: UploadStore, urls: UploadUrls): PictureSource & { dispose: () => void } {
  const svgUrls = new Map<string, string>()
  return {
    async element(id) {
      const row = await store.get(id)
      if (!row) return undefined
      if (row.type !== 'svg') {
        const url = await urls.url(id)
        return url ? loadImage(url) : undefined
      }
      let url = svgUrls.get(id)
      if (!url) {
        url = URL.createObjectURL(new Blob([sizedForScreen(await row.blob.text(), row)], { type: 'image/svg+xml' }))
        svgUrls.set(id, url)
      }
      return loadImage(url)
    },
    async file(id) {
      const row = await store.get(id)
      return row && { type: row.type, blob: row.blob }
    },
    dispose() {
      for (const url of svgUrls.values()) URL.revokeObjectURL(url)
      svgUrls.clear()
    },
  }
}
