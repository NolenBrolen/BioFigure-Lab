// @vitest-environment jsdom
/* Frame together (BIO-81): several icons in one framed icon with one caption. */
import '../test/canvas-stub'

import { ActiveSelection, FabricText, Point, Rect, type FabricObject, type Group } from 'fabric'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { quickActionGroups, type Commands } from './canvas-actions'
import { FigureCanvas, type CanvasState } from './FigureCanvas'
import { IconCard, cardIcons } from './icon-card'

let figure: FigureCanvas | undefined
/** What the panels were last told. */
let shown: CanvasState | undefined

afterEach(async () => {
  await figure?.dispose()
  figure = undefined
})

const svg = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="100" fill="${color}"/><circle cx="64" cy="114" r="14" fill="#56b4e9"/></svg>`
const BLUE = svg('#0072b2')

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  figure = new FigureCanvas(element, { width: 1000, height: 800 })
  figure.subscribe((next) => (shown = next))
  return figure
}

/** Icons of different sizes at these places, selected together. */
async function selectedIcons(f: FigureCanvas, spots: { x: number; y: number }[]): Promise<Group[]> {
  const icons: Group[] = []
  for (const [i, at] of spots.entries()) icons.push((await f.addSvg(BLUE, `Icon ${i + 1}`, at, 60 + i * 15)) as Group)
  f.canvas.setActiveObject(new ActiveSelection(icons, { canvas: f.canvas }))
  return icons
}

/** Where an object's middle is on the page, also inside a framed icon. */
const middle = (object: FabricObject) => {
  const matrix = object.calcTransformMatrix()
  return new Point(matrix[4] ?? 0, matrix[5] ?? 0)
}
const card = (f: FigureCanvas) => f.canvas.getObjects().find((object): object is IconCard => object instanceof IconCard)!
const frameRect = (c: IconCard) => c.getObjects().find((part): part is Rect => part instanceof Rect)!
const wide = (icon: Group) => icon.getScaledWidth() * (icon.group?.scaleX ?? 1)

describe('frame together', () => {
  it('frames icons spread across into one framed icon, left to right, at one size, 12 px apart, with their names as the caption; spread down lines them up down; one undo gives them back', async () => {
    const f = makeFigure()
    const icons = await selectedIcons(f, [{ x: 500, y: 300 }, { x: 200, y: 310 }, { x: 350, y: 290 }])
    f.frameTogether('outlined')
    expect(f.canvas.getObjects()).toHaveLength(1)
    const framed = card(f)
    expect(framed.cardFrame).toMatchObject({ direction: 'across', style: 'outlined' })
    const inside = cardIcons(framed)
    expect(inside).toHaveLength(3)
    // Left to right by where they were: 200, 350, 500.
    expect(inside.map((icon) => (icon as FabricObject & { name?: string }).name)).toEqual(['Icon 2', 'Icon 3', 'Icon 1'])
    expect(framed.cardCaption).toBe('Icon 2, Icon 3, Icon 1')
    // All the same size, the mean of the three.
    expect(new Set(inside.map((icon) => icon.scaleX.toFixed(4))).size).toBe(1)
    const meanScale = icons.reduce((total, icon) => total + icon.scaleX, 0) / 3
    expect(inside[0]!.scaleX).toBeCloseTo(meanScale, 4)
    // 12 px between neighbors, all on one line.
    const [a, b, c] = inside as [Group, Group, Group]
    expect(middle(b).x - middle(a).x - wide(a)).toBeCloseTo(12, 1)
    expect(middle(c).x - middle(b).x - wide(b)).toBeCloseTo(12, 1)
    expect(middle(a).y).toBeCloseTo(middle(c).y, 3)
    // The framed icon is selected, where the selection's middle was.
    expect(f.canvas.getActiveObject()).toBe(framed)
    expect(shown?.selection).toMatchObject({ kind: 'icon', framedIcons: 3 })

    f.undo()
    await new Promise((resolve) => setTimeout(resolve))
    expect(f.canvas.getObjects()).toHaveLength(3)
    expect(f.canvas.getObjects().some((object) => object instanceof IconCard)).toBe(false)

    // Spread down.
    f.canvas.discardActiveObject()
    f.canvas.getObjects().forEach((object, i) => {
      object.set({ left: 400 + i * 4, top: 100 + i * 150 })
      object.setCoords()
    })
    f.canvas.setActiveObject(new ActiveSelection(f.canvas.getObjects(), { canvas: f.canvas }))
    f.frameTogether('tile')
    expect(card(f).cardFrame?.direction).toBe('down')
  })

  it('the Gap and Across/Down settings keep the framed icon where it is; resizing it grows the icons evenly and keeps the padding and caption size', async () => {
    const f = makeFigure()
    await selectedIcons(f, [{ x: 200, y: 300 }, { x: 350, y: 300 }])
    f.frameTogether('outlined')
    const before = middle(card(f))
    f.setFrame({ gap: 30 }, 'frame-gap')
    expect(middle(card(f)).x).toBeCloseTo(before.x, 1)
    expect(middle(card(f)).y).toBeCloseTo(before.y, 1)
    const [a, b] = cardIcons(card(f)) as [Group, Group]
    expect(middle(b).x - middle(a).x - wide(a)).toBeCloseTo(30, 1)
    f.setFrame({ direction: 'down' })
    const [top, bottom] = cardIcons(card(f)) as [Group, Group]
    expect(middle(bottom).y).toBeGreaterThan(middle(top).y + wide(top) / 2)
    expect(middle(card(f)).x).toBeCloseTo(before.x, 1)

    // Resize: the icons grow together; padding and the caption's size stay.
    f.setFrame({ direction: 'across' })
    const padding = card(f).cardFrame!.padding
    const sizeBefore = cardIcons(card(f)).map((icon) => icon.getScaledWidth())
    f.canvas.setActiveObject(card(f))
    f.resize({ width: card(f).getScaledWidth() * 1.6 }, true)
    const resized = card(f)
    const grown = cardIcons(resized)
    expect(grown[0]!.getScaledWidth()).toBeGreaterThan(sizeBefore[0]! * 1.2)
    expect(grown[1]!.getScaledWidth() / grown[0]!.getScaledWidth()).toBeCloseTo(sizeBefore[1]! / sizeBefore[0]!, 3)
    const caption = resized.getObjects().find((part): part is FabricText => part instanceof FabricText)!
    expect(caption.fontSize * caption.scaleX).toBeCloseTo(12, 3)
    const content = grown.reduce((total, icon) => total + icon.getScaledWidth(), 0) + 30
    expect(frameRect(resized).width - content).toBeCloseTo(2 * padding, 0)
  })

  it('No frame lets all the icons go loose where they are, each with its own id, selected together', async () => {
    const f = makeFigure()
    await selectedIcons(f, [{ x: 200, y: 300 }, { x: 350, y: 300 }, { x: 500, y: 300 }])
    f.frameTogether('tile')
    const places = cardIcons(card(f)).map(middle)
    f.removeFrame()
    const loose = f.canvas.getObjects()
    expect(loose).toHaveLength(3)
    expect(loose.some((object) => object instanceof IconCard)).toBe(false)
    loose.forEach((object, i) => {
      expect(object.getCenterPoint().x).toBeCloseTo(places[i]!.x, 1)
      expect(object.getCenterPoint().y).toBeCloseTo(places[i]!.y, 1)
    })
    expect(new Set(loose.map((object) => (object as FabricObject & { figureId?: string }).figureId)).size).toBe(3)
    expect(f.canvas.getActiveObjects()).toHaveLength(3)
    expect(shown?.selection?.count).toBe(3)
  })

  it('a picked icon is replaced in its own slot at its own size, the others stay; Escape lets go of the pick', async () => {
    const f = makeFigure()
    await selectedIcons(f, [{ x: 200, y: 300 }, { x: 350, y: 300 }, { x: 500, y: 300 }])
    f.frameTogether('outlined')
    const [first, second, third] = cardIcons(card(f)) as [Group, Group, Group]
    const spots = [first, second, third].map(middle)
    const scale = second.scaleX
    // A double-click on the second icon picks it.
    f.canvas.fire('mouse:dblclick', { e: new MouseEvent('dblclick'), target: card(f), scenePoint: spots[1]! } as never)
    expect(shown?.selection).toMatchObject({ iconPicked: true, framedIcons: 3 })
    // Its color changes alone.
    f.change({ fill: '#d55e00' })
    const painted = (icon: Group) => icon.getObjects().some((part) => part.fill === '#d55e00')
    expect([painted(first), painted(second), painted(third)]).toEqual([false, true, false])

    expect(await f.replaceHeldIcon(svg('#009e73'), 'Cell')).toBe(true)
    const after = cardIcons(card(f))
    expect(after).toHaveLength(3)
    expect(after[0]).toBe(first)
    expect(after[2]).toBe(third)
    expect(after[1]).not.toBe(second)
    expect((after[1] as FabricObject & { name?: string }).name).toBe('Cell')
    expect(after[1]!.scaleX).toBeCloseTo(scale, 4)
    after.forEach((icon, i) => {
      expect(middle(icon).x).toBeCloseTo(spots[i]!.x, 1)
      expect(middle(icon).y).toBeCloseTo(spots[i]!.y, 1)
    })
    expect(shown?.selection?.iconPicked).toBe(true)
    expect(f.tableKey({ key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })).toBe(true)
    expect(shown?.selection?.iconPicked).toBeFalsy()
  })

  it('a frame change reaches every selected framed icon in one undo step, and rows where they differ are mixed', async () => {
    const f = makeFigure()
    const one = (await f.addSvg(BLUE, 'One', { x: 200, y: 300 })) as Group
    const two = (await f.addSvg(svg('#d55e00'), 'Two', { x: 500, y: 300 })) as Group
    for (const icon of [one, two]) {
      f.canvas.setActiveObject(icon)
      f.addFrame('tile')
    }
    const [first, second] = f.canvas.getObjects() as [IconCard, IconCard]
    f.canvas.setActiveObject(first)
    f.setFrame({ padding: 20 })
    f.canvas.setActiveObject(new ActiveSelection(f.canvas.getObjects(), { canvas: f.canvas }))
    expect(shown?.selection?.frames).toMatchObject({ count: 2, style: 'tile' })
    expect(shown?.selection?.frames?.padding).toBeUndefined()
    expect(shown?.selection?.frames?.fill).toBeUndefined()

    f.setFrame({ padding: 8, outline: '#000000' })
    const now = f.canvas.getObjects() as IconCard[]
    expect(now.map((each) => each.cardFrame?.padding)).toEqual([8, 8])
    expect(now.map((each) => each.cardFrame?.outline)).toEqual(['#000000', '#000000'])
    expect(f.canvas.getActiveObjects()).toHaveLength(2)
    expect(shown?.selection?.frames?.padding).toBe(8)

    // A style picks each frame's color from its own icon.
    f.addFrame('outlined')
    const outlined = f.canvas.getObjects() as IconCard[]
    expect(outlined.map((each) => each.cardFrame?.style)).toEqual(['outlined', 'outlined'])
    f.undo()
    await new Promise((resolve) => setTimeout(resolve))
    const undone = f.canvas.getObjects() as IconCard[]
    expect(undone.map((each) => each.cardFrame?.style)).toEqual(['tile', 'tile'])
    expect(undone.map((each) => each.cardFrame?.padding)).toEqual([8, 8])
    expect(first).not.toBe(second)
  })

  it('the bar offers Frame for several plain icons only', async () => {
    const f = makeFigure()
    await selectedIcons(f, [{ x: 200, y: 300 }, { x: 350, y: 300 }])
    expect(shown?.selection).toMatchObject({ kind: 'multiple', canFrameTogether: true })
    const commands = {} as Commands
    const labels = (info: NonNullable<CanvasState['selection']>) => quickActionGroups(info, commands, { onMore: vi.fn(), onFrameTogether: vi.fn() }).flatMap((group) => group.actions.map((action) => action.label))
    expect(labels(shown!.selection!)).toEqual(['Group', 'Frame', 'Lock', 'More actions'])
    // Frame frames them straight away in the last style used, with no widget (the owner's call).
    const onFrameTogether = vi.fn()
    const frame = quickActionGroups(shown!.selection!, commands, { onMore: vi.fn(), onFrameTogether })
      .flatMap((group) => group.actions)
      .find((action) => action.label === 'Frame')
    if (frame && 'onClick' in frame) frame.onClick?.(document.createElement('button'))
    expect(onFrameTogether).toHaveBeenCalledOnce()

    // A framed icon among them: no Frame.
    const [first, second] = f.canvas.getObjects() as [Group, Group]
    f.canvas.discardActiveObject()
    f.canvas.setActiveObject(first)
    f.addFrame('tile')
    f.canvas.discardActiveObject()
    f.canvas.setActiveObject(new ActiveSelection([f.canvas.getObjects()[0]!, second], { canvas: f.canvas }))
    expect(shown?.selection?.canFrameTogether).toBeUndefined()
    expect(labels(shown!.selection!)).not.toContain('Frame')
  })
})
