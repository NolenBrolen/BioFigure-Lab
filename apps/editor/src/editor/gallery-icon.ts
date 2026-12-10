import { FigureCanvas } from './FigureCanvas'
import { iconById, loadIconSvg, placementSize } from './icon-library'
import { DEFAULT_PAGE } from './page-size'
import type { Slide } from './storage'
import { mmToPx } from './units'

export async function prepareGalleryIcon(id: string, signal: AbortSignal): Promise<Pick<Slide, 'canvas' | 'thumbnail'> | undefined> {
  const icon = iconById(id)
  if (!icon) return undefined
  const svg = await loadIconSvg(id)
  signal.throwIfAborted()
  if (!svg) return undefined

  const canvas = new FigureCanvas(document.createElement('canvas'), {
    width: mmToPx(DEFAULT_PAGE.width),
    height: mmToPx(DEFAULT_PAGE.height),
  })
  try {
    await canvas.addSvg(svg, icon.name, undefined, placementSize(icon), icon.id)
    signal.throwIfAborted()
    return { canvas: canvas.serialize(), thumbnail: canvas.thumbnail() }
  } finally {
    void canvas.dispose()
  }
}
