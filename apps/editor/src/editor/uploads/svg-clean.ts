import createDOMPurify from 'dompurify'

import { refusal, type Refusal } from './types'

export type CleanSvg = { ok: true; svg: string; width: number; height: number }

const NOT_READABLE = refusal('svgNotReadable')
const NOT_ALLOWED = refusal('svgNotAllowed')
const EMPTY = refusal('svgEmpty')

const SVG_NS = 'http://www.w3.org/2000/svg'
const SIZE_UNITS_PX: Record<string, number> = { '': 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }

const allowedLink = (value: string) => /^#[^\s]+$/.test(value.trim()) || /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]*$/i.test(value.trim())

export function cleanCss(css: string): string {
  return css
    .replace(/\\/g, '')
    .replace(/@import[^;]*(;|$)/gi, '')
    .replace(/url\(\s*(?!['"]?\s*#)[^)]*\)/gi, 'none')
    .replace(/(?:-webkit-)?image-set\s*\([^)]*\)/gi, 'none')
    .replace(/(?:-webkit-)?image-set\s*\(/gi, 'none(')
    .replace(/expression\s*\(/gi, '(')
}

const LINK_ATTRIBUTES = new Set(['href', 'xlink:href'])
const ANIMATIONS = new Set(['animate', 'set', 'animatetransform', 'animatemotion'])

let purifier: ReturnType<typeof createDOMPurify> | undefined
function configure(): ReturnType<typeof createDOMPurify> {
  if (purifier) return purifier
  const DOMPurify = createDOMPurify(window)
  purifier = DOMPurify
  DOMPurify.addHook('uponSanitizeElement', (node) => {
    const name = node.nodeName.toLowerCase()
    if (name === 'style') node.textContent = cleanCss(node.textContent ?? '')
    if (ANIMATIONS.has(name)) {
      const target = (node as Element).getAttribute('attributeName')?.toLowerCase()
      if (target && LINK_ATTRIBUTES.has(target)) node.parentNode?.removeChild(node)
    }
  })
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    const name = data.attrName.toLowerCase()
    if (LINK_ATTRIBUTES.has(name)) {
      if (!allowedLink(data.attrValue)) data.keepAttr = false
      else data.forceKeepAttr = true
      return
    }
    if (name === 'style') {
      data.attrValue = cleanCss(data.attrValue)
      return
    }
    // A browser reads fill, filter, clip-path, ... as CSS, where escapes could spell `url(` in disguise (`u\rl(`,
    data.attrValue = data.attrValue.replace(/\\/g, '')
    if (/(url|image-set)\s*\(/i.test(data.attrValue) && cleanCss(data.attrValue) !== data.attrValue) data.keepAttr = false
  })
  return DOMPurify
}

function pixels(value: string | null): number | undefined {
  const match = /^\s*([0-9]*\.?[0-9]+(?:e[+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value ?? '')
  const unit = match?.[2]?.toLowerCase()
  if (!match || unit === undefined || !(unit in SIZE_UNITS_PX)) return undefined
  const size = parseFloat(match[1] ?? '') * (SIZE_UNITS_PX[unit] ?? 1)
  return size > 0 && Number.isFinite(size) ? size : undefined
}

function viewBoxSize(value: string | null): { width: number; height: number } | undefined {
  const numbers = (value ?? '').trim().split(/[\s,]+/).map(Number)
  if (numbers.length !== 4 || numbers.some((n) => !Number.isFinite(n))) return undefined
  const [, , width, height] = numbers as [number, number, number, number]
  return width > 0 && height > 0 ? { width, height } : undefined
}

export function cleanSvg(text: string): CleanSvg | Refusal {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) return NOT_ALLOWED

  const parsed = new DOMParser().parseFromString(text, 'image/svg+xml')
  const root = parsed.documentElement
  if (parsed.getElementsByTagName('parsererror').length > 0 || root.localName !== 'svg' || root.namespaceURI !== SVG_NS) {
    return NOT_READABLE
  }

  const DOMPurify = configure()
  DOMPurify.sanitize(root, {
    IN_PLACE: true,
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ['use'],
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'embed', 'object', 'audio', 'video', 'set', 'metadata'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  if (root.localName !== 'svg' || root.querySelectorAll('*').length === 0) return EMPTY

  const box = viewBoxSize(root.getAttribute('viewBox'))
  let w = pixels(root.getAttribute('width'))
  let h = pixels(root.getAttribute('height'))
  if (box) {
    if (w === undefined && h === undefined) [w, h] = [box.width, box.height]
    else if (w === undefined) w = h! * (box.width / box.height)
    else if (h === undefined) h = w * (box.height / box.width)
  }
  if (w !== undefined && !Number.isFinite(w)) w = undefined
  if (h !== undefined && !Number.isFinite(h)) h = undefined
  w ??= 300
  h ??= 150
  if (!box) root.setAttribute('viewBox', `0 0 ${w} ${h}`)
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', SVG_NS)

  return { ok: true, svg: new XMLSerializer().serializeToString(root), width: round(w), height: round(h) }
}

function round(n: number): number {
  const rounded = Math.round(n * 100) / 100
  return Number.isFinite(rounded) ? Math.max(rounded, 0.01) : n
}
