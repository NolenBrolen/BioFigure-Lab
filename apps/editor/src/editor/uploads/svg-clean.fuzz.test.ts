// @vitest-environment jsdom
import { FUZZ } from '@biofigure-lab/uploads/fuzz-settings'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { cleanSvg } from './svg-clean'

const SVG_NS = 'http://www.w3.org/2000/svg'


const TAGS = [
  'g', 'rect', 'circle', 'path', 'text', 'tspan', 'defs', 'linearGradient', 'stop', 'clipPath', 'mask', 'pattern',
  'use', 'image', 'symbol', 'marker', 'filter', 'feImage', 'feFlood', 'a', 'switch',
  'script', 'SCRIPT', 'foreignObject', 'iframe', 'embed', 'object', 'audio', 'video', 'set', 'animate',
  'animateTransform', 'animateMotion', 'metadata', 'style', 'html:div', 'html:img', 'html:script',
]

const ATTRIBUTES = [
  'id', 'fill', 'stroke', 'd', 'x', 'y', 'width', 'height', 'transform', 'style', 'href', 'xlink:href', 'filter',
  'clip-path', 'mask', 'marker-end', 'cursor', 'class', 'onload', 'onClick', 'ONMOUSEOVER', 'onbegin', 'onend',
  'attributeName', 'to', 'from', 'values', 'begin', 'data-x', 'aria-label', 'src', 'xml:base',
]

const VALUES = [
  '#a', 'url(#a)', 'red', '10', 'M0 0L10 10', 'href', 'xlink:href', 'fill',
  'url(http://evil.test/x)', 'url( "https://evil.test/x#f" )', 'URL(//evil.test/x)', "url('evil.png')",
  'javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/svg+xml;base64,PHN2Zz4=',
  'data:image/png;base64,iVBORw0KGgo=', 'data:image/png;base64,iVBOR w0KGgo= ', 'http://evil.test/a.png', '//evil.test/a.png',
  'fill:url(http://evil.test/x)', 'fill:url(#a)', 'background:image-set("http://evil.test/x.png" 1x)',
  '-webkit-image-set(url(x.png) 1x)', '@import "http://evil.test/x.css"', 'width:expression(alert(1))',
  '\\75 rl(http://evil.test/x)', 'fill:\\75rl(http://evil.test/x)', 'u\\rl(http://evil.test/x)', 'url\\(http://evil.test/x)',
]

const RAW_VALUES = ['&#117;rl(http://evil.test/x)', 'fill:&#x75;rl(http://evil.test/x)', '&#x6A;avascript:alert(1)', '&#35;a']

const TEXTS = [
  'Label', 'alert(1)', '@import url(http://evil.test/x.css);', 'rect{fill:url(http://evil.test/x)}', 'rect{fill:url(#a)}',
  '@\\69mport "http://evil.test/x.css";', 'rect{fill:\\75rl(http://evil.test/x)}', 'rect{background:image-set("x.png" 1x)}',
  '<![CDATA[@import "http://evil.test/x.css"; rect{fill:url(//evil.test/y)}]]>', '&#64;import "http://evil.test/x.css";',
]

const SIZES = ['100', '4.5cm', '12pt', '2in', '0.001', '0.004', '1e-9', '1e308', '-5', '0', '50%', 'abc', '', ' 30 ', 'Infinity', '1e3px']
const VIEW_BOXES = ['0 0 100 50', '0,0,10,10', '0 0 0 0', '0 0 1e308 1', '0 0 0.001 0.001', 'a b c d', '0 0 -10 10', '0 0 100']

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const attribute = fc
  .tuple(fc.constantFrom(...ATTRIBUTES), fc.oneof(fc.constantFrom(...VALUES).map(escape), fc.constantFrom(...RAW_VALUES), fc.string({ maxLength: 12 }).map(escape)))
  .map(([name, value]) => ` ${name}="${value}"`)

const text = fc.oneof(fc.constantFrom(...TEXTS), fc.string({ maxLength: 12 }).map(escape))

const { element } = fc.letrec<{ element: string }>((tie) => ({
  element: fc
    .tuple(fc.constantFrom(...TAGS), fc.array(attribute, { maxLength: 4 }), fc.array(fc.oneof({ depthSize: 'small' }, text, tie('element')), { maxLength: 3 }))
    .map(([tag, attributes, children]) => `<${tag}${attributes.join('')}>${children.join('')}</${tag}>`),
}))

const rootAttributes = fc
  .record({ width: fc.option(fc.constantFrom(...SIZES)), height: fc.option(fc.constantFrom(...SIZES)), viewBox: fc.option(fc.constantFrom(...VIEW_BOXES)) }, { requiredKeys: [] })
  .map((sizes) => Object.entries(sizes).map(([name, value]) => (value === null || value === undefined ? '' : ` ${name}="${value}"`)).join(''))

const NAMESPACES = ` xmlns="${SVG_NS}" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:html="http://www.w3.org/1999/xhtml"`
const PROLOGUES = ['', '<?xml version="1.0"?>', '<?xml version="1.0"?>\n<!-- made by hand -->\n', '<!DOCTYPE svg>', '<!DOCTYPE svg [<!ENTITY a "b">]>']

const generatedSvg = fc
  .tuple(fc.constantFrom(...PROLOGUES), rootAttributes, fc.array(element, { maxLength: 4 }))
  .map(([prologue, sizes, children]) => `${prologue}<svg${NAMESPACES}${sizes}>${children.join('')}</svg>`)

const anySvg = fc.oneof({ arbitrary: generatedSvg, weight: 8 }, { arbitrary: fc.string({ maxLength: 80 }), weight: 1 }, { arbitrary: fc.string({ unit: 'binary', maxLength: 80 }), weight: 1 })


const unescapeCss = (css: string) =>
  css.replace(/\\([0-9a-f]{1,6})\s?|\\([\s\S])/gi, (_, hex: string | undefined, char: string | undefined) => (hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff) || 0xfffd) : (char ?? '')))

const OUTSIDE_URL = /url\(\s*(?!['"]?\s*#)/i

function cssProblems(css: string, where: string, sheet: boolean): string[] {
  const read = unescapeCss(css)
  const problems: string[] = []
  if (OUTSIDE_URL.test(read)) problems.push(`${where}: url() to an outside file`)
  if (/image-set\s*\(/i.test(read)) problems.push(`${where}: image-set()`)
  if (sheet && /expression\s*\(/i.test(read)) problems.push(`${where}: expression()`)
  if (sheet && /@import/i.test(read)) problems.push(`${where}: @import`)
  return problems
}

const CSS_ATTRIBUTES = new Set(['style', 'fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker-start', 'marker-mid', 'marker-end', 'cursor'])

const FORBIDDEN = new Set(['script', 'foreignobject', 'iframe', 'embed', 'object', 'audio', 'video', 'set', 'metadata'])
const ANIMATIONS = new Set(['animate', 'animatetransform', 'animatemotion'])
const SAFE_LINK = /^(#\S+|data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]*)$/i

function unsafeParts(svg: string): string[] {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  if (doc.getElementsByTagName('parsererror').length > 0) return ['the cleaned SVG cannot be read back']
  const problems: string[] = []
  for (const el of [doc.documentElement, ...Array.from(doc.documentElement.querySelectorAll('*'))]) {
    const name = el.localName.toLowerCase()
    if (el.namespaceURI !== SVG_NS) problems.push(`<${el.tagName}> outside the SVG namespace`)
    if (FORBIDDEN.has(name)) problems.push(`<${el.tagName}> kept`)
    if (name === 'style') problems.push(...cssProblems(el.textContent, '<style>', true))
    if (ANIMATIONS.has(name) && /^(xlink:)?href$/i.test(el.getAttribute('attributeName') ?? '')) problems.push(`<${el.tagName}> animating a link`)
    for (const attr of Array.from(el.attributes)) {
      const where = `<${el.tagName} ${attr.name}="${attr.value}">`
      if (/^on/i.test(attr.localName)) problems.push(`${where}: event handler`)
      if (attr.localName.toLowerCase() === 'href' && !SAFE_LINK.test(attr.value.trim())) problems.push(`${where}: link outside the file`)
      const attrName = attr.localName.toLowerCase()
      if (CSS_ATTRIBUTES.has(attrName)) problems.push(...cssProblems(attr.value, where, attrName === 'style'))
      else if (OUTSIDE_URL.test(attr.value)) problems.push(`${where}: url() to an outside file`)
    }
  }
  return problems
}

describe('cleaning random SVG uploads', () => {
  it('answers every file; an accepted SVG can only draw, has a real size, and cleans to itself again', () => {
    fc.assert(
      fc.property(anySvg, (input) => {
        const result = cleanSvg(input)
        if (!result.ok) {
          expect(result.message).not.toBe('')
          return
        }
        expect(unsafeParts(result.svg)).toEqual([])
        expect(Number.isFinite(result.width) && result.width > 0, `width ${result.width}`).toBe(true)
        expect(Number.isFinite(result.height) && result.height > 0, `height ${result.height}`).toBe(true)
        expect(cleanSvg(result.svg)).toEqual(result)
      }),
      FUZZ,
    )
  })
})
