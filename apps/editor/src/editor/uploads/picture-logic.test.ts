// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { mmToPx, pxToMm } from '../units'
import { fitInside, fitNewPicture, inlineSvg, isPictureFile, maxCorner, NEW_PICTURE_MM, pasteRoute, removalOf, snapsOnResize } from './picture-logic'

const PAGE = { width: mmToPx(180), height: mmToPx(120) }

describe('how big a new picture starts', () => {
  it('keeps its proportions and its longest side at 60 mm, however many pixels it has', () => {
    const size = fitNewPicture({ width: 4000, height: 3000 }, PAGE)
    expect(pxToMm(size.width)).toBeCloseTo(NEW_PICTURE_MM)
    expect(size.width / size.height).toBeCloseTo(4 / 3)
    const tall = fitNewPicture({ width: 100, height: 400 }, PAGE)
    expect(pxToMm(tall.height)).toBeCloseTo(NEW_PICTURE_MM)
    expect(tall.width / tall.height).toBeCloseTo(0.25)
  })

  it('is never bigger than the page inside its margins', () => {
    const small = { width: mmToPx(50), height: mmToPx(30) }
    const size = fitNewPicture({ width: 3000, height: 2000 }, small)
    expect(size.width).toBeLessThanOrEqual(small.width - 2 * mmToPx(4) + 0.001)
    expect(size.height).toBeLessThanOrEqual(small.height - 2 * mmToPx(4) + 0.001)
    expect(size.width / size.height).toBeCloseTo(1.5)
  })

  it('fits a swapped-in picture inside the old one, and rounds corners no further than half the shorter side', () => {
    expect(fitInside({ width: 200, height: 100 }, { width: 50, height: 100 })).toEqual({ width: 50, height: 100 })
    expect(fitInside({ width: 200, height: 100 }, { width: 400, height: 100 })).toEqual({ width: 200, height: 50 })
    expect(maxCorner({ width: 200, height: 60 })).toBe(30)
  })
})

const NS = 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
const SVG = `<svg ${NS} viewBox="0 0 10 10" width="10" height="10"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/></linearGradient><clipPath id="c"><rect width="5" height="5"/></clipPath></defs><style>#a{fill:url(#g)} .k{stroke:#000}</style><rect id="a" class="k" width="10" height="10" fill="url(#g)" clip-path="url(#c)" style="filter:url(#g)"/><use href="#a" xlink:href="#a"/></svg>`
const place = { x: 0, y: 0, width: 10, height: 10 }

describe('an SVG picture inside an exported SVG', () => {
  it('moves every id and everything pointing at one under the prefix', () => {
    const out = inlineSvg(SVG, 'up1_', place)!
    expect(out).toContain('id="up1_g"')
    expect(out).toContain('id="up1_c"')
    expect(out).toContain('id="up1_a"')
    expect(out).toContain('fill="url(#up1_g)"')
    expect(out).toContain('clip-path="url(#up1_c)"')
    expect(out).toContain('filter:url(#up1_g)')
    expect(out).toContain('href="#up1_a"')
    expect(out).toContain('#up1_a{fill:url(#up1_g)}')
    expect(out).toContain('.up1_k{stroke:#000}')
    expect(out).toContain('class="up1_k"')
    expect(out).not.toMatch(/id="(g|c|a)"/)
  })

  it('keeps two placements of the same picture apart', () => {
    const ids = (text: string) => [...text.matchAll(/ id="([^"]+)"/g)].map((match) => match[1])
    const first = inlineSvg(SVG, 'up1_', place)!
    const second = inlineSvg(SVG, 'up2_', place)!
    expect(ids(first).filter((id) => ids(second).includes(id))).toEqual([])
  })

  it('sets where and how big it is drawn, and refuses anything that is not an SVG', () => {
    const out = inlineSvg(SVG, 'p_', { x: -5, y: -3, width: 120, height: 90 })!
    expect(out).toMatch(/^<svg [^>]*x="-5"/)
    expect(out).toMatch(/^<svg [^>]*width="120"/)
    expect(out).toMatch(/^<svg [^>]*height="90"/)
    expect(inlineSvg('<html xmlns="http://www.w3.org/1999/xhtml"></html>', 'p_', place)).toBeUndefined()
  })
})

describe('where a paste goes', () => {
  it('goes to the picture when the system clipboard has one, else to the app’s own paste, never both', () => {
    expect(pasteRoute([{ type: 'image/png', name: 'image.png' }])).toBe('pictures')
    expect(pasteRoute([{ type: '', name: 'figure.SVG' }])).toBe('pictures')
    expect(pasteRoute([{ type: 'application/pdf', name: 'paper.pdf' }])).toBe('internal')
    expect(pasteRoute([])).toBe('internal')
    expect(isPictureFile({ type: 'text/plain', name: 'notes.txt' })).toBe(false)
  })
})

describe('Remove in the Uploads panel', () => {
  it('deletes a picture nothing uses and only hides one a figure still shows', () => {
    expect(removalOf(false)).toBe('delete')
    expect(removalOf(true)).toBe('hide')
  })
})

describe('resizing with a handle', () => {
  it('pulls every kind of object to guides except pictures, which resize freely', () => {
    expect(snapsOnResize('picture')).toBe(false)
    for (const kind of ['icon', 'shape', 'text', 'graph', 'table', 'group', 'arrow', 'line']) expect(snapsOnResize(kind)).toBe(true)
  })
})
