// @vitest-environment jsdom
import '../test/canvas-stub'

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { ActiveSelection, IText, Rect, type Group } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { FigureCanvas, FigureGroup } from './FigureCanvas'
import { readTextStyle } from './text-style'

const fixture = (name: string) => readFileSync(join(import.meta.dirname, '..', 'test', 'fixtures', name), 'utf8')

const settle = () => new Promise((resolve) => setTimeout(resolve))

let figure: FigureCanvas | undefined
afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 1000, height: 800 })
  return figure
}

describe('a matplotlib chart on the page', () => {
  it('lands as one selected group whose text is real, editable text, within the page', async () => {
    const page = makeFigure()
    const result = await page.addMatplotlibChart(fixture('mpl-text.svg'), 'growth')
    expect(result).toEqual({ ok: true, text: 'text' })
    const [group, ...others] = page.canvas.getObjects()
    expect(others).toEqual([])
    expect(group).toBeInstanceOf(FigureGroup)
    expect((group as Group).get('name')).toBe('growth')
    expect(page.canvas.getActiveObject()).toBe(group)
    const texts = (group as Group).getObjects().filter((part): part is IText => part instanceof IText)
    expect(texts.map((text) => text.text).sort()).toEqual(['0', 'Control', 'Growth', 'Weight (g)'])
    const box = (group as Group).getBoundingRect()
    expect(box.width).toBeLessThanOrEqual(1000)
    expect(box.height).toBeLessThanOrEqual(800)
  })

  it('is one undo step, and Undo takes it away again', async () => {
    const page = makeFigure()
    await page.addMatplotlibChart(fixture('mpl-text.svg'), 'growth')
    page.undo()
    await settle()
    expect(page.canvas.getObjects()).toHaveLength(0)
    page.redo()
    await settle()
    expect(page.canvas.getObjects()).toHaveLength(1)
  })

  it('comes apart with Ungroup into parts that can be restyled and deleted one by one', async () => {
    const page = makeFigure()
    await page.addMatplotlibChart(fixture('mpl-text.svg'), 'growth')
    const parts = (page.canvas.getObjects()[0] as Group).getObjects().length
    page.ungroup()
    const loose = page.canvas.getObjects()
    expect(loose).toHaveLength(parts)
    const title = loose.find((part): part is IText => part instanceof IText && part.text === 'Growth')!
    title.set({ fill: '#cc0000', fontFamily: 'Lora', fontSize: 20 })
    expect(title.fill).toBe('#cc0000')
    page.canvas.remove(loose.find((part) => !(part instanceof IText))!)
    expect(page.canvas.getObjects()).toHaveLength(parts - 1)
  })

  it('is placed at one scale for width and height, and its text is the size typed in the Text panel after Ungroup (BIO-284)', async () => {
    const page = makeFigure()
    await page.addMatplotlibChart(fixture('mpl-text.svg'), 'growth')
    const group = page.canvas.getObjects()[0] as Group
    expect(group.scaleX).toBeCloseTo(group.scaleY, 10)
    page.ungroup()
    const title = page.canvas.getObjects().find((part): part is IText => part instanceof IText && part.text === 'Growth')!
    // 12 pt in the file (16 px): the panel shows 12 and the text carries no stretch of its own.
    expect(title.scaleX).toBe(1)
    expect(title.scaleY).toBe(1)
    expect(readTextStyle(title).size * 0.75).toBeCloseTo(12, 1)
    page.canvas.setActiveObject(title)
    await page.changeText({ size: 14 / 0.75 }) // the panel's pt, in px
    // What is drawn: font size x stretch x 0.75 (px to pt).
    expect(title.fontSize * title.scaleY * 0.75).toBeCloseTo(14, 5)
    expect(title.scaleX).toBe(1)
    expect(title.scaleY).toBe(1)
  })

  it('folds a stretch the text got from a group into its font size when ungrouped, looking the same', () => {
    const page = makeFigure()
    const text = new IText('Hello', { left: 10, top: 10, fontSize: 20 })
    const rect = new Rect({ left: 0, top: 0, width: 50, height: 50 })
    page.canvas.add(text, rect)
    page.canvas.setActiveObject(new ActiveSelection([text, rect], { canvas: page.canvas }))
    page.group()
    const group = page.canvas.getObjects()[0] as Group
    group.set({ scaleX: 1.5, scaleY: 1.5 })
    page.canvas.setActiveObject(group)
    page.ungroup()
    expect(text.scaleY).toBe(1)
    expect(text.scaleX).toBe(1)
    expect(text.fontSize).toBeCloseTo(30, 5)
  })

  it('says when the letters were saved as outlines, and still brings the shapes in', async () => {
    const page = makeFigure()
    const result = await page.addMatplotlibChart(fixture('mpl-glyphs.svg'), 'outlined')
    expect(result).toEqual({ ok: true, text: 'outlined' })
    const group = page.canvas.getObjects()[0] as Group
    expect(group.getObjects().some((part) => part instanceof IText)).toBe(false)
    expect(group.getObjects().length).toBeGreaterThan(3)
  })

  it('refuses a file that is not a readable SVG and leaves the page alone', async () => {
    const page = makeFigure()
    const result = await page.addMatplotlibChart('<svg xmlns="http://www.w3.org/2000/svg"><script>x</script>', 'broken')
    expect(result.ok).toBe(false)
    expect(page.canvas.getObjects()).toHaveLength(0)
  })
})
