// @vitest-environment jsdom
/* Framed icon bugs found 2026-11-27/28: placement (BIO-131), colors (BIO-132), caption typing (BIO-133). */
import '../test/canvas-stub'

import { ActiveSelection, IText, Path, Point, Rect, util, type FabricObject, type Group } from 'fabric'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PRESET_GROUPS } from '../screen/ShapeProperties'
import { FigureCanvas, type CanvasState } from './FigureCanvas'
import { IconCard, cardCaptionText, cardIcon, cardIcons, styleSettings, tint } from './icon-card'

// A made-up library icon, so the tests run without the icon pack.
vi.mock('./icon-library', async (importOriginal) => {
  const library = await importOriginal<typeof import('./icon-library')>()
  const made = { id: 'test/library-icon', name: 'Library icon', category: 'test', keywords: [] }
  return { ...library, iconById: (id: string) => (id === made.id ? made : library.iconById(id)) }
})

let figure: FigureCanvas | undefined

afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

/** What the panels were last told. */
let shown: CanvasState | undefined

const settle = () => new Promise((resolve) => setTimeout(resolve))

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${body}</svg>`
const SVG = svg('<rect width="128" height="100" fill="#0072b2"/><circle cx="64" cy="114" r="14" fill="#56b4e9"/>')

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 1000, height: 800 })
  figure.subscribe((next) => (shown = next))
  return figure
}

/** Add an icon, frame it and give back the framed icon, selected. */
async function framed(f: FigureCanvas, style: Parameters<FigureCanvas['addFrame']>[0] = 'tile', at = { x: 300, y: 200 }, markup = SVG, iconId?: string): Promise<IconCard> {
  const icon = await f.addSvg(markup, 'Antibody', at, 74, iconId)
  f.canvas.setActiveObject(icon)
  f.addFrame(style)
  return f.canvas.getActiveObject() as IconCard
}

const active = (f: FigureCanvas) => f.canvas.getActiveObject() as IconCard
const frameRect = (card: IconCard) => card.getObjects().find((part): part is Rect => part instanceof Rect)!

function expectAt(point: Point, wanted: Point) {
  expect(point.x).toBeCloseTo(wanted.x, 3)
  expect(point.y).toBeCloseTo(wanted.y, 3)
}

/** WCAG contrast between two "#rrggbb" colors. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

describe('framed icon placement', () => {
  it.each([
    ['tile', 0],
    ['chip', 0],
    ['header', 0],
    ['tile', 30],
  ] as const)('building a %s framed icon again, turned %i degrees, never moves it', async (style, angle) => {
    const f = makeFigure()
    const card = await framed(f, style)
    card.rotate(angle)
    card.setCoords()
    const middle = card.getCenterPoint()
    const padding = card.cardFrame!.padding
    f.setFrame({ padding: padding + 6 })
    expectAt(active(f).getCenterPoint(), middle)
    f.setFrame({ padding })
    f.setCaption('IgG')
    f.setCaption('IgG1 antibody')
    await f.setCaptionStyle({ underline: true })
    f.setFrame({ fill: '#f8e2b2' })
    expectAt(active(f).getCenterPoint(), middle)
  })

  it('a typed width or height is the whole framed icon’s, with the top-left corner kept', async () => {
    const f = makeFigure()
    const card = await framed(f, 'outlined')
    f.setFrame({ caption: 'none' })
    const corner = active(f).getPointByOrigin('left', 'top')
    expect(card).toBeInstanceOf(IconCard)
    f.resize({ width: 60 }, true)
    expect(active(f).getScaledWidth()).toBeCloseTo(60, 1)
    expectAt(active(f).getPointByOrigin('left', 'top'), corner)
    f.resize({ height: 150 }, true)
    expect(active(f).getScaledHeight()).toBeCloseTo(150, 1)
    expectAt(active(f).getPointByOrigin('left', 'top'), corner)
  })

  it('a typed width under what the caption needs keeps the icon as big as that width allows', async () => {
    const f = makeFigure()
    await framed(f, 'tile')
    f.setCaption('A rather long caption, wider than the icon')
    const caption = cardCaptionText(active(f))!.width
    f.resize({ width: 10 }, true)
    const card = active(f)
    expect(card.getScaledWidth()).toBeCloseTo(caption + 2 * card.cardFrame!.padding, 1)
    expect(card.getObjects().find((part) => part.type === 'group')!.getScaledWidth()).toBeCloseTo(caption, 1)
  })

  it('framed icons resized together keep their size when changed afterwards', async () => {
    const f = makeFigure()
    const first = await framed(f, 'tile', { x: 200, y: 200 })
    const second = await framed(f, 'tile', { x: 500, y: 200 })
    f.canvas.discardActiveObject()
    const selection = new ActiveSelection([first, second], { canvas: f.canvas })
    f.canvas.setActiveObject(selection)
    selection.set({ scaleX: 1.5, scaleY: 1.5 })
    f.canvas.fire('object:modified', { target: selection, action: 'scale' })
    expect(first.scaleX).toBe(1)
    expect(second.scaleX).toBe(1)
    expect(f.canvas.getActiveObjects()).toHaveLength(2)
    f.canvas.discardActiveObject()
    f.canvas.setActiveObject(first)
    const size = [first.width, first.height]
    f.setFrame({ padding: first.cardFrame!.padding })
    expect(active(f).getScaledWidth()).toBeCloseTo(size[0]!, 3)
    expect(active(f).getScaledHeight()).toBeCloseTo(size[1]!, 3)
  })

  it('versions of a library icon drawn a little differently get the same frame', async () => {
    const f = makeFigure()
    const one = await framed(f, 'tile', { x: 200, y: 200 }, svg('<rect x="20" y="20" width="80" height="80" fill="#0072b2"/><circle cx="60" cy="60" r="9" fill="#56b4e9"/>'), 'test/library-icon')
    const other = await framed(f, 'tile', { x: 500, y: 200 }, svg('<rect x="19" y="20" width="82" height="81" fill="#0072b2"/><circle cx="60" cy="60" r="9" fill="#56b4e9"/>'), 'test/library-icon')
    // The two are added at the same drawn area, so compare frame height per unit of icon scale.
    const perUnit = (card: IconCard) => {
      const icon = card.getObjects().find((part) => part.type === 'group')!
      return (frameRect(card).height - 2 * card.cardFrame!.padding - cardCaptionText(card)!.height - 4) / icon.scaleY
    }
    expect(perUnit(one)).toBeCloseTo(128, 3)
    expect(perUnit(other)).toBeCloseTo(128, 3)
  })
})

describe('framed icon colors', () => {
  it('reads the icon’s color when it arrives as rgba', async () => {
    expect(styleSettings('tile', 'rgba(230,159,0,1)').fill).toBe(tint('#e69f00'))
    expect(styleSettings('outlined', 'rgba(230,159,0,1)').outline).toBe('#e69f00')
    const f = makeFigure()
    const card = await framed(f, 'header')
    expect(card.cardFrame!.outline).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('every preset leaves the caption readable, inside the frame and under it', async () => {
    const f = makeFigure()
    await framed(f, 'outlined')
    // Picked in the Text tab earlier: a preset goes over it.
    await f.setCaptionStyle({ color: '#d55e00' })
    for (const caption of ['inside', 'below'] as const) {
      f.setFrame({ caption })
      for (const preset of PRESET_GROUPS.flatMap((group) => group.presets)) {
        f.setFrame({ fill: preset.fill || null, outline: preset.stroke, text: preset.text })
        const background = caption === 'inside' && preset.fill ? preset.fill : '#ffffff'
        const color = cardCaptionText(active(f))!.fill as string
        expect(contrast(color, background), `${preset.name}, ${caption}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('a header card with no outline gets a strip in a darker shade of its fill, with text that reads on it', async () => {
    const f = makeFigure()
    await framed(f, 'header')
    f.setFrame({ outline: null })
    const strip = active(f).getObjects().find((part): part is Path => part instanceof Path)!
    expect(strip.fill).toBe('#e0e0e0')
    expect(contrast(cardCaptionText(active(f))!.fill as string, '#e0e0e0')).toBeGreaterThanOrEqual(4.5)
    f.setFrame({ fill: '#24185f' })
    expect(cardCaptionText(active(f))!.fill).toBe('#ffffff')
  })

  it('"In this figure" lists the frame’s fill and outline and the caption’s color', async () => {
    const f = makeFigure()
    await framed(f, 'outlined')
    f.setFrame({ fill: '#fbf7c6', outline: '#882255' })
    await f.setCaptionStyle({ color: '#123456' })
    expect(f.usedColors()).toEqual(expect.arrayContaining(['#fbf7c6', '#882255', '#123456']))
  })
})

describe('typing a framed icon’s caption on the page', () => {
  const doubleClickCaption = (f: FigureCanvas, card: IconCard) => {
    const caption = cardCaptionText(card)!
    const scenePoint = caption.getRelativeCenterPoint().transform(card.calcTransformMatrix())
    f.canvas.fire('mouse:dblclick', { target: card as FabricObject, scenePoint, e: new MouseEvent('dblclick') } as never)
  }

  it('a double-click types in place: the panel follows, the framed icon stays put, one undo step', async () => {
    const f = makeFigure()
    const card = await framed(f, 'tile')
    const middle = card.getCenterPoint()
    doubleClickCaption(f, card)
    const box = f.canvas.getActiveObject() as IText
    expect(box.isEditing).toBe(true)
    for (const text of ['Antibody I', 'Antibody IgG, a rather long name']) {
      box.hiddenTextarea!.value = text
      box.selectionStart = box.selectionEnd = text.length
      ;(box as IText & { hiddenTextarea: HTMLTextAreaElement }).onInput(new Event('input'))
    }
    await settle()
    expect(shown?.selection).toMatchObject({ kind: 'icon', frame: { captionText: 'Antibody IgG, a rather long name' } })
    const typed = f.canvas.getObjects().find((object): object is IconCard => object instanceof IconCard)!
    expectAt(typed.getCenterPoint(), middle)
    box.exitEditing()
    await settle()
    // The typing box is gone and the framed icon is selected again, its caption drawn by itself.
    expect(f.canvas.getObjects()).toEqual([typed])
    expect(f.canvas.getActiveObject()).toBe(typed)
    expect(Object.hasOwn(cardCaptionText(typed)!, 'render')).toBe(false)
    f.undo()
    await settle()
    expect((f.canvas.getObjects()[0] as IconCard).cardCaption).toBe('Antibody')
  })
})

describe('Flip (BIO-145)', () => {
  it('Shift+H mirrors a loose icon, and undo puts it back', async () => {
    const f = makeFigure()
    const icon = await f.addSvg(SVG, 'Antibody', { x: 300, y: 200 }, 74)
    f.canvas.setActiveObject(icon)
    const middle = icon.getCenterPoint()
    f.flip('horizontal')
    expect(icon.flipX).toBe(true)
    expectAt(icon.getCenterPoint(), middle)
    f.undo()
    await settle()
    expect(f.canvas.getObjects()[0]!.flipX).toBe(false)
  })

  it('a framed icon mirrors the icon inside, keeps its caption readable and stays where it was', async () => {
    const f = makeFigure()
    await framed(f, 'tile', { x: 300, y: 200 }, SVG, 'test/library-icon')
    f.setCaption('Antibody')
    const middle = active(f).getCenterPoint()
    f.flip('vertical')
    const flipped = active(f)
    expect(cardIcon(flipped)!.flipY).toBe(true)
    expect(flipped.flipY).toBe(false)
    expect(cardCaptionText(flipped)!.flipY).toBe(false)
    expectAt(flipped.getCenterPoint(), middle)
    f.flip('vertical')
    expect(cardIcon(active(f))!.flipY).toBe(false)
  })
  it('two icons framed together: a flip swaps their ends and the caption stays upright under them', async () => {
    const f = makeFigure()
    const a = (await f.addSvg(SVG, 'Left', { x: 200, y: 300 }, 60)) as Group
    const b = (await f.addSvg(SVG, 'Right', { x: 400, y: 300 }, 60)) as Group
    f.canvas.setActiveObject(new ActiveSelection([a, b], { canvas: f.canvas }))
    f.frameTogether('tile')
    const names = () => cardIcons(active(f)).map((icon) => (icon as Group & { name?: string }).name)
    const upright = () => {
      const card = active(f)
      const caption = util.qrDecompose(cardCaptionText(card)!.calcTransformMatrix())
      const icon = util.qrDecompose(cardIcon(card)!.calcTransformMatrix())
      expect(card.angle).toBe(0)
      expect(Math.abs(caption.angle) % 360).toBeCloseTo(0, 3)
      expect(caption.translateY).toBeGreaterThan(icon.translateY)
    }
    upright()
    const middle = active(f).getCenterPoint()
    f.flip('horizontal')
    expect(names()).toEqual(['Right', 'Left'])
    upright()
    expectAt(active(f).getCenterPoint(), middle)
    f.flip('vertical')
    upright()
    f.flip('horizontal')
    expect(names()).toEqual(['Left', 'Right'])
    upright()
  })
})
