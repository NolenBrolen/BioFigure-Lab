import { mmToPx } from '../units'

export const NEW_PICTURE_MM = 60

type Size = { width: number; height: number }

export function fitNewPicture(natural: Size, page: Size, marginMm = 4): Size {
  if (!(natural.width > 0 && natural.height > 0)) return { width: 1, height: 1 }
  const margin = mmToPx(marginMm)
  const room = { width: Math.max(1, page.width - 2 * margin), height: Math.max(1, page.height - 2 * margin) }
  const scale = Math.min(mmToPx(NEW_PICTURE_MM) / Math.max(natural.width, natural.height), room.width / natural.width, room.height / natural.height)
  return { width: natural.width * scale, height: natural.height * scale }
}

export function fitMatplotlibChart(natural: Size, page: Size, marginMm = 4): Size {
  if (!(natural.width > 0 && natural.height > 0)) return { width: 1, height: 1 }
  const margin = mmToPx(marginMm)
  const real = { width: mmToPx((natural.width * 25.4) / 96), height: mmToPx((natural.height * 25.4) / 96) }
  const scale = Math.min(1, Math.max(1, page.width - 2 * margin) / real.width, Math.max(1, page.height - 2 * margin) / real.height)
  return { width: real.width * scale, height: real.height * scale }
}

export function fitInside(box: Size, natural: Size): Size {
  if (!(natural.width > 0 && natural.height > 0)) return box
  const scale = Math.min(box.width / natural.width, box.height / natural.height)
  return { width: natural.width * scale, height: natural.height * scale }
}

export const maxCorner = (size: Size): number => Math.max(0, Math.min(size.width, size.height) / 2)

const URL_REFERENCE = /url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g

function scopeCss(css: string, prefix: string): string {
  return css
    .replace(URL_REFERENCE, (_all, quote: string, id: string) => `url(${quote}#${prefix}${id}${quote})`)
    .replace(/([^{}]+)\{/g, (_all, selectors: string) => `${selectors.replace(/#(-?[_a-zA-Z][\w-]*)/g, `#${prefix}$1`).replace(/\.(-?[_a-zA-Z][\w-]*)/g, `.${prefix}$1`)}{`)
}

export function inlineSvg(svg: string, prefix: string, place: { x: number; y: number; width: number; height: number }): string | undefined {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  if (root.localName !== 'svg') return undefined
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (element.localName === 'style') element.textContent = scopeCss(element.textContent ?? '', prefix)
    for (const attribute of [...element.attributes]) {
      const { name, value } = attribute
      if (name === 'id') attribute.value = prefix + value
      else if (name === 'class') attribute.value = value.split(/\s+/).filter(Boolean).map((each) => prefix + each).join(' ')
      else if ((name === 'href' || name === 'xlink:href') && value.trim().startsWith('#')) attribute.value = `#${prefix}${value.trim().slice(1)}`
      else if (name === 'style') attribute.value = scopeCss(`x{${value}}`, prefix).slice(2, -1)
      else if (value.includes('url(')) attribute.value = value.replace(URL_REFERENCE, (_all, quote: string, id: string) => `url(${quote}#${prefix}${id}${quote})`)
    }
  }
  root.setAttribute('x', String(place.x))
  root.setAttribute('y', String(place.y))
  root.setAttribute('width', String(place.width))
  root.setAttribute('height', String(place.height))
  return new XMLSerializer().serializeToString(root)
}

export function pasteRoute(items: readonly { type: string; name?: string }[]): 'pictures' | 'internal' {
  return items.some(isPictureFile) ? 'pictures' : 'internal'
}

export const isPictureFile = (file: { type: string; name?: string }): boolean => file.type.startsWith('image/') || /\.(png|jpe?g|webp|svg)$/i.test(file.name ?? '')

export const removalOf = (stillUsed: boolean): 'hide' | 'delete' => (stillUsed ? 'hide' : 'delete')

export const PICTURE_STEP_PX = 14

export const UPLOAD_DRAG_TYPE = 'application/x-biofigure-upload'

export const ACCEPTED_FILES = 'image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg'

export const snapsOnResize = (kind: string): boolean => kind !== 'picture'
