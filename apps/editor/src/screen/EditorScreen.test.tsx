/*
 * BIO-158: slide steps are undone in order with the drawing, and leaving the
 * page asks first only while a change isn't saved.
 */
import '../test/canvas-stub'

import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { EDITOR_PHONE_QUERY, PHONE_QUERY } from '@biofigure-lab/ui/lib/use-media-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { APP_EVENT } from '../app-events'
import { debugTargets } from '../debug/debug-targets'
import { libraryIcons } from '../editor/icon-library'
import { FigureStore, type Figure } from '../editor/storage'
import { EditorScreen } from './EditorScreen'

vi.mock('../site/site', async () => ({ site: (await import('../site/no-site')).noSite }))

let store: FigureStore
afterEach(() => store.close())

async function open({ phone = false } = {}) {
  store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
  const made = await store.create({ width: 85, height: 60 }, 'Western blot')
  const user = userEvent.setup()
  render(
    <TooltipProvider delay={0}>
      <ToastProvider>
        <EditorScreen figure={made} store={store} onBack={vi.fn()} />
        <ToastViewport />
      </ToastProvider>
    </TooltipProvider>,
  )
  // Phones have no slide strip.
  await screen.findByRole('button', { name: phone ? 'Undo' : 'Slide 1' })
  await waitFor(() => expect(debugTargets.figure).not.toBeNull())
  return { user, id: made.id }
}

const strip = () => screen.getByRole('region', { name: 'Slides' })
const slideCount = () => within(strip()).getAllByRole('button', { name: /^Slide \d+$/ }).length
const press = (name: 'Undo' | 'Redo') => fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: name === 'Redo' })
const button = (name: string) => screen.getByRole('button', { name })
const objects = () => debugTargets.figure?.canvas.getObjects().length
const draw = () => act(() => void debugTargets.figure?.addShape({ kind: 'rectangle', left: 100, top: 100, width: 60, height: 40, fill: '#d1e6f1', stroke: '#000000', strokeWidth: 1 }))
const isOff = (name: string) => button(name).getAttribute('aria-disabled') === 'true'
/** Whether the browser would ask before leaving. */
const asksBeforeLeaving = () => {
  const event = new Event('beforeunload', { cancelable: true })
  act(() => void window.dispatchEvent(event))
  return event.defaultPrevented
}

describe('slide steps and Undo', { timeout: 30_000 }, () => {
  it('takes back adding a slide, after what was drawn on it, and brings it back', async () => {
    const { user } = await open()
    await user.click(button('Add slide'))
    await waitFor(() => expect(slideCount()).toBe(2))
    await waitFor(() => expect(isOff('Undo')).toBe(false))

    draw()
    expect(objects()).toBe(1)
    press('Undo')
    await waitFor(() => expect(objects()).toBe(0))
    expect(slideCount()).toBe(2)

    press('Undo')
    await waitFor(() => expect(slideCount()).toBe(1))
    expect(isOff('Undo')).toBe(true)

    press('Redo')
    await waitFor(() => expect(slideCount()).toBe(2))
    press('Redo')
    await waitFor(() => expect(objects()).toBe(1))
  })

  it('takes back duplicating and moving a slide, one step each, and saves the order', async () => {
    const { user, id } = await open()
    const order = async () => (await store.get(id))?.slides.map((slide) => slide.id) ?? []
    await user.click(button('Add slide'))
    await waitFor(async () => expect(await order()).toHaveLength(2))
    const added = await order()

    // Alt+Left moves the slide itself.
    fireEvent.keyDown(button('Slide 2'), { key: 'ArrowLeft', altKey: true })
    await waitFor(async () => expect(await order()).toEqual([added[1], added[0]]))
    await user.click(button('Undo'))
    await waitFor(async () => expect(await order()).toEqual(added))

    fireEvent.contextMenu(button('Slide 2'))
    await user.click(await screen.findByRole('menuitem', { name: 'Duplicate slide' }))
    await waitFor(() => expect(slideCount()).toBe(3))
    await user.click(button('Undo'))
    await waitFor(() => expect(slideCount()).toBe(2))
  })
})

describe('leaving while a change is not saved', { timeout: 30_000 }, () => {
  it('asks only until the change is saved', async () => {
    const { user, id } = await open()
    // Opening the figure changes nothing.
    expect(asksBeforeLeaving()).toBe(false)

    await user.click(button('Western blot'))
    await user.keyboard('{Control>}a{/Control}Name 100{Enter}')
    expect(asksBeforeLeaving()).toBe(true)
    await waitFor(async () => expect((await store.get(id))?.name).toBe('Name 100'))
    await waitFor(() => expect(asksBeforeLeaving()).toBe(false))
  })
})

describe('the phone editor (BIO-203)', { timeout: 30_000 }, () => {
  afterEach(() => vi.restoreAllMocks())
  const asPhone = () => {
    const real = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === EDITOR_PHONE_QUERY || query === PHONE_QUERY ? ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(query),
    )
  }

  it('opens a Text sheet from the Text tab, and only Place text puts a text on the page', async () => {
    asPhone()
    const { user } = await open({ phone: true })
    await user.click(button('Text'))
    expect(objects()).toBe(0)
    await user.click(await screen.findByRole('button', { name: 'Place text' }))
    expect(objects()).toBe(1)
  })

  it('keeps typing in the cell after Edit cell in the menu', async () => {
    asPhone()
    const { user } = await open({ phone: true })
    act(() => {
      const figure = debugTargets.figure!
      figure.addTable()
      figure.tableKey({ key: 'Escape', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false })
      const table = figure.canvas.getActiveObject()!
      figure.canvas.renderAll()
      const box = table.getBoundingRect()
      figure.selectForMenu({ x: (box.left + 8) * figure.zoom, y: (box.top + 8) * figure.zoom })
    })
    await user.click(button('More actions'))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit cell' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(screen.getByRole('textbox', { name: 'Cell text' })).toHaveFocus()
  })
})

/*
 * BIO-285, as logged with two windows: B drags rectangle 2; meanwhile B's sync check brings in A's move of
 * rectangle 1 and writes it to B's storage (B had nothing saved yet, so no clash). The editor used to keep its
 * canvas as it was and save it, putting rectangle 1 back over A's move, which then went to A too.
 */
describe('a change from another device arriving while an edit here is not saved (BIO-285)', { timeout: 60_000 }, () => {
  afterEach(() => vi.restoreAllMocks())
  /** Generous: the full check runs hundreds of test files at once. */
  const settled = { timeout: 20_000 }
  type Saved = { objects: { left: number; top: number }[] }
  const parse = (canvas: string | undefined) => (JSON.parse(canvas ?? '{}') as Partial<Saved>).objects ?? []
  const lefts = (canvas: string | undefined) => parse(canvas).map((object) => Math.round(object.left))
  const tops = (canvas: string | undefined) => parse(canvas).map((object) => Math.round(object.top))
  const syncBase = (figure: Figure, version: number) => ({ version, name: figure.name, page: figure.page, deletedAt: null, slides: [] })

  /** Two rectangles, saved and marked as synced (without a sync change to take in). */
  async function twoRectangles() {
    const opened = await open()
    act(() => {
      for (const left of [20, 200]) debugTargets.figure?.addShape({ kind: 'rectangle', left, top: 40, width: 60, height: 40, fill: '#d1e6f1', stroke: '#000000', strokeWidth: 1 })
    })
    await waitFor(async () => expect(lefts((await store.get(opened.id))?.slides[0]?.canvas)).toHaveLength(2), settled)
    await waitFor(() => expect(asksBeforeLeaving()).toBe(false), settled)
    const synced = (await store.getStored(opened.id))!
    await store.markSynced(opened.id, syncBase(synced, 7), synced.updatedAt)
    return { ...opened, synced }
  }

  /** What sync writes: the other device's version of the slide, from the same start (`readAt` is what sync read). */
  function writeTheirs(synced: Figure, change: (objects: Saved['objects']) => void) {
    const theirs = JSON.parse(synced.slides[0]!.canvas!) as Saved
    change(theirs.objects)
    const slide = { ...synced.slides[0]!, canvas: JSON.stringify(theirs) }
    return store.applySync({ ...synced, slides: [slide], updatedAt: synced.updatedAt + 1 }, syncBase(synced, 8), false, synced.updatedAt)
  }

  /** This screen moves objects (not saved yet), and the other device's version is written before it is saved. */
  async function moveWhileTheirsArrives(here: (objects: Saved['objects']) => void, there: (objects: Saved['objects']) => void, { saveMeanwhile = false } = {}) {
    const { id, synced } = await twoRectangles()
    act(() => {
      const figure = debugTargets.figure!
      const objects = figure.canvas.getObjects()
      const moved = objects.map((object) => ({ left: object.left, top: object.top }))
      here(moved)
      objects.forEach((object, i) => object.set({ left: moved[i]!.left, top: moved[i]!.top }).setCoords())
      figure.canvas.fire('object:modified', { target: objects[0]! })
    })
    const writing = writeTheirs(synced, there)
    // Leaving the window saves at once: worked out from the screen before sync's write, written after it (its
    // write waits for sync's, which started first).
    if (saveMeanwhile) act(() => void window.dispatchEvent(new Event('blur')))
    expect(await writing).toBe(true)
    return { id, start: lefts(synced.slides[0]!.canvas), startTop: tops(synced.slides[0]!.canvas) }
  }

  it('keeps both moves when the two changed different objects', async () => {
    const { id, start, startTop } = await moveWhileTheirsArrives(
      (mine) => void (mine[1]!.left += 50),
      (theirs) => void (theirs[0]!.top += 80),
    )
    const both = { lefts: [start[0], start[1]! + 50], tops: [startTop[0]! + 80, startTop[1]] }
    await waitFor(async () => {
      const canvas = (await store.get(id))?.slides[0]?.canvas
      expect({ lefts: lefts(canvas), tops: tops(canvas) }).toEqual(both)
    }, settled)
    const shown = debugTargets.figure!.canvas.getObjects()
    expect({ lefts: shown.map((object) => Math.round(object.left)), tops: shown.map((object) => Math.round(object.top)) }).toEqual(both)
    expect(await store.dirtyIds()).toEqual([id])
    expect(slideCount()).toBe(1)
  })

  it('keeps both moves when a save here was already on its way as the other device’s change was written', async () => {
    const { id, start, startTop } = await moveWhileTheirsArrives(
      (mine) => void (mine[1]!.left += 50),
      (theirs) => void (theirs[0]!.top += 80),
      { saveMeanwhile: true },
    )
    await waitFor(async () => {
      const canvas = (await store.get(id))?.slides[0]?.canvas
      expect({ lefts: lefts(canvas), tops: tops(canvas) }).toEqual({ lefts: [start[0], start[1]! + 50], tops: [startTop[0]! + 80, startTop[1]] })
    }, settled)
  })

  it('lets a drag still going on finish, and keeps where it ends as well as the other device’s move', async () => {
    const { id, synced } = await twoRectangles()
    const figure = debugTargets.figure!
    const waits = vi.spyOn(figure, 'whenPointerFree')
    const second = figure.canvas.getObjects()[1]!
    const startLeft = Math.round(second.left)
    // The pointer is still down on rectangle 2 when the other device's move of rectangle 1 is written.
    figure.canvas._currentTransform = { target: second } as unknown as typeof figure.canvas._currentTransform
    act(() => void second.set({ left: second.left + 20 }).setCoords())
    expect(await writeTheirs(synced, (theirs) => void (theirs[0]!.top += 80))).toBe(true)
    // The change is being taken in while the drag goes on; then the drag ends further along.
    await waitFor(() => expect(waits).toHaveBeenCalled(), settled)
    act(() => {
      second.set({ left: second.left + 30 }).setCoords()
      figure.canvas._currentTransform = null
      figure.canvas.fire('object:modified', { target: second })
    })
    await waitFor(async () => {
      const canvas = (await store.get(id))?.slides[0]?.canvas
      expect({ left: lefts(canvas)[1], top: tops(canvas)[0] }).toEqual({ left: startLeft + 50, top: tops(synced.slides[0]!.canvas)[0]! + 80 })
    }, settled)
  })

  it('keeps both versions, the other one in place and this one as a copy after it, when both moved the same object', async () => {
    const { id, start } = await moveWhileTheirsArrives(
      (mine) => void (mine[0]!.left += 50),
      (theirs) => void (theirs[0]!.left += 80),
    )
    await waitFor(async () => expect((await store.get(id))?.slides).toHaveLength(2), settled)
    const slides = (await store.get(id))!.slides
    expect(slides.map((slide) => lefts(slide.canvas)[0])).toEqual([start[0]! + 80, start[0]! + 50])
    expect(slides[1]).toMatchObject({ clashCopy: true })
    expect(slides[1]?.id).toMatch(/^clash-/)
  })
})

describe('what the statistics script hears about icons', { timeout: 60_000 }, () => {
  it.runIf(libraryIcons.length > 0)('hears the icon only once it is on the page, and again for a later click', async () => {
    const heard: { name: string; value?: string }[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent<{ name: string; value?: string }>).detail)
    window.addEventListener(APP_EVENT, listen)
    try {
      const { user } = await open()
      await user.type(screen.getByRole('searchbox', { name: 'Search icons' }), 'lab freezer')
      const tile = (await screen.findAllByRole('button', { name: /freezer/i }))[0]!
      await user.click(tile)
      await waitFor(() => expect(objects()).toBe(1), { timeout: 20_000 })
      const used = heard.filter((event) => event.name === 'icon_used')
      expect(used).toHaveLength(1)
      // The file name only, like a download's: no folder, no ending
      expect(used[0]?.value).toMatch(/^[a-z0-9-]*freezer[a-z0-9-]*$/)
      // A copy of what is there is not a use of the library
      await act(async () => { await debugTargets.figure?.duplicate() })
      expect(heard.filter((event) => event.name === 'icon_used')).toHaveLength(1)
    } finally {
      window.removeEventListener(APP_EVENT, listen)
    }
  })
})
