// @vitest-environment jsdom
import '../../test/canvas-stub'

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { IText } from 'fabric'
import { describe, expect, it } from 'vitest'

import { readMatplotlibChart } from './matplotlib-import'
import { cleanMatplotlibSvg, isMatplotlibSvg } from './matplotlib-svg'

const fixture = (name: string) => readFileSync(join(import.meta.dirname, '..', '..', 'test', 'fixtures', name), 'utf8')
const withText = fixture('mpl-text.svg')
const withGlyphs = fixture('mpl-glyphs.svg')

describe('matplotlib SVGs', () => {
  it('are recognized by the Matplotlib creator in their metadata, and other SVGs are not', () => {
    expect(isMatplotlibSvg(withText)).toBe(true)
    expect(isMatplotlibSvg(withGlyphs)).toBe(true)
    expect(isMatplotlibSvg('<svg xmlns="http://www.w3.org/2000/svg" width="5" height="5"><rect width="5" height="5"/></svg>')).toBe(false)
    expect(isMatplotlibSvg(withText.replace(/Matplotlib v[^<]*/g, 'Another editor'))).toBe(false)
  })

  it('go through the same cleaning: clip paths, <use> markers and text survive, scripts and outside links do not', () => {
    const dirty = withText.replace('<g id="figure_1">', '<g id="figure_1" onload="alert(1)"><script>alert(2)</script><image href="http://evil.test/x.png" width="5" height="5"/>')
    const cleaned = cleanMatplotlibSvg(dirty)
    if (!cleaned.ok) throw new Error(cleaned.message)
    for (const part of ['<clipPath', 'clip-path="url(#pclip)"', '<use', 'href="#mdot"', '>Control<', '>Weight (g)<']) expect(cleaned.svg).toContain(part)
    expect(cleaned.svg).not.toMatch(/script|alert|onload|evil|metadata/i)
  })

  it('refuse any DOCTYPE other than the plain standard one', () => {
    const entity = withText.replace(/<!DOCTYPE[\s\S]*?svg11\.dtd">/, '<!DOCTYPE svg [<!ENTITY x "boom">]>')
    expect(cleanMatplotlibSvg(entity).ok).toBe(false)
  })

  it('keep real text editable when saved with svg.fonttype none', async () => {
    const chart = await readMatplotlibChart(withText)
    if (!chart.ok) throw new Error(chart.message)
    expect(chart.text).toBe('text')
    const texts = chart.objects.filter((object): object is IText => object instanceof IText)
    expect(texts.map((text) => text.text).sort()).toEqual(['0', 'Control', 'Growth', 'Weight (g)'])
    expect(chart.objects.length).toBeGreaterThan(texts.length)
  })

  it('give each text its real size and a #rrggbb color, so the Text panel reads them right', async () => {
    const chart = await readMatplotlibChart(withText)
    if (!chart.ok) throw new Error(chart.message)
    const texts = chart.objects.filter((object): object is IText => object instanceof IText)
    const title = texts.find((text) => text.text === 'Growth')!
    // The size the panel shows is fontSize alone, so what is drawn (fontSize × scale) is what is shown.
    expect(title.scaleY).toBe(1)
    expect(title.scaleX).toBe(1)
    expect(title.fontSize).toBeCloseTo(16, 1) // 12px in the file, drawn at 96 per inch
    for (const text of texts) expect(text.fill).toMatch(/^#[0-9a-f]{6}$/)
    expect(title.fill).toBe('#000000')
  })

  it('say when the letters are outlines, and leave no text to edit', async () => {
    const chart = await readMatplotlibChart(withGlyphs)
    if (!chart.ok) throw new Error(chart.message)
    expect(chart.text).toBe('outlined')
    expect(chart.objects.some((object) => object instanceof IText)).toBe(false)
  })
})
