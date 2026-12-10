import { useEffect, useState, type RefObject } from 'react'

const MAX_SIDE = 256

const thumbnails = new Map<string, string>()
const failed = new Set<string>()
let queue: Promise<unknown> = Promise.resolve()

const canDraw = () => typeof document !== 'undefined' && typeof URL.createObjectURL === 'function'

function sideFor(element: Element | null | undefined): number {
  const width = element?.getBoundingClientRect().width || 128
  const wanted = Math.ceil((width * (window.devicePixelRatio || 1)) / 64) * 64
  return Math.min(MAX_SIDE, Math.max(64, wanted))
}

function draw(svg: string, side: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image(side, side)
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = side
      canvas.height = side
      const context = canvas.getContext('2d')
      if (!context) return reject(new Error('No canvas'))
      context.drawImage(image, 0, 0, side, side)
      canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('No picture'))), 'image/png')
    }
    image.onerror = () => reject(new Error('Picture did not load'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

export function useIconThumbnail(iconId: string, svg: string | undefined, sized: RefObject<Element | null>): string | null | undefined {
  const [, redraw] = useState(0)
  const ready = thumbnails.get(iconId)
  const give = !svg || ready !== undefined ? false : failed.has(iconId) || !canDraw()

  useEffect(() => {
    if (!svg || thumbnails.has(iconId) || failed.has(iconId) || !canDraw()) return
    let live = true
    const side = sideFor(sized.current)
    const next = queue.then(() => (thumbnails.has(iconId) ? undefined : draw(svg, side))).then(
      (url) => {
        if (url) thumbnails.set(iconId, url)
      },
      () => {
        failed.add(iconId)
      },
    )
    queue = next
    void next.then(() => live && redraw((n) => n + 1))
    return () => {
      live = false
    }
  }, [iconId, svg, sized])

  if (!svg) return undefined
  if (ready !== undefined) return ready
  return give ? null : undefined
}
