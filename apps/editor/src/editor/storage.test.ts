import { Dexie } from 'dexie'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { defaultHeight, mmError, parseMm, presetFor } from './page-size'
import { FigureStore, OLD_BACKUP_KEY, OLD_KEY, type StoreChange } from './storage'

let clock = 1000
let store: FigureStore | undefined
const newStore = () => {
  store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, () => (clock += 1))
  return store
}
afterEach(() => store?.close())

const fakeStorage = (entries: Record<string, string>) => {
  const map = new Map(Object.entries(entries))
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

describe('figures saved in the browser', () => {
  it('opens a figure saved before slides as a one-slide figure, keeping the old copy', async () => {
    const indexedDB = new IDBFactory()
    const old = new Dexie('biofigure-lab', { indexedDB, IDBKeyRange })
    old.version(1).stores({ figures: 'id, updatedAt' })
    await old.table('figures').add({
      id: 'old', name: 'Old cell', page: { width: 85, height: 60 }, canvas: '{"objects":[1]}', thumbnail: 'data:,A', createdAt: 1, updatedAt: 1,
    })
    old.close()

    store = new FigureStore({ indexedDB, IDBKeyRange })
    const figure = await store.get('old')
    expect(figure?.slides).toHaveLength(1)
    expect(figure?.slides[0]).toMatchObject({ canvas: '{"objects":[1]}', thumbnail: 'data:,A' })
    expect(figure?.canvas).toBe('{"objects":[1]}')
  })

  it('gives a new figure one empty slide', async () => {
    const figure = await newStore().create({ width: 85, height: 60 })
    expect(figure.slides).toHaveLength(1)
    expect(figure.slides[0]?.canvas).toBeUndefined()
  })

  it('keeps several figures, each with its own name, page size and contents, last edited first', async () => {
    const figures = newStore()
    const first = await figures.create({ width: 85, height: 60 }, 'Phagocytosis')
    const second = await figures.create({ width: 174, height: 120 })
    await figures.save(first.id, { slides: [{ id: 's1', canvas: '{"objects":[]}' }], thumbnail: 'data:image/png;base64,AA' })

    const list = await figures.list()
    expect(list.map((figure) => figure.name)).toEqual(['Phagocytosis', 'Untitled figure'])
    expect(list[0]).toMatchObject({ page: { width: 85, height: 60 }, slides: [{ id: 's1', canvas: '{"objects":[]}' }], thumbnail: 'data:image/png;base64,AA' })
    expect(await figures.get(second.id)).toMatchObject({ page: { width: 174, height: 120 } })
  })

  it('deletes at once and brings a figure back with undo, in its old place', async () => {
    const figures = newStore()
    const older = await figures.create({ width: 85, height: 60 }, 'Older')
    await figures.create({ width: 85, height: 60 }, 'Newer')

    await figures.remove(older.id)
    expect((await figures.list()).map((figure) => figure.name)).toEqual(['Newer'])
    expect(await figures.get(older.id)).toBeUndefined()

    await figures.restore(older.id)
    expect((await figures.list()).map((figure) => figure.name)).toEqual(['Newer', 'Older'])
  })

  it('moves the old single figure over once, keeping a copy', async () => {
    const figures = newStore()
    const storage = fakeStorage({ [OLD_KEY]: JSON.stringify({ name: 'My cell', canvas: '{"objects":[1]}' }) })

    await Promise.all([figures.moveOldFigure(storage), figures.moveOldFigure(storage)])
    await figures.moveOldFigure(storage)

    const list = await figures.list()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ name: 'My cell', slides: [{ canvas: '{"objects":[1]}' }], page: { width: 174, height: 120 } })
    expect(storage.map.has(OLD_KEY)).toBe(false)
    expect(storage.map.get(OLD_BACKUP_KEY)).toContain('My cell')
  })

  it('does nothing when there is no old figure or storage is blocked', async () => {
    const figures = newStore()
    await figures.moveOldFigure(fakeStorage({}))
    await figures.moveOldFigure({
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    })
    expect(await figures.list()).toEqual([])
  })
})

describe('saved data sets (Your data)', () => {
  const groups = [
    { name: 'Control', values: [1, 2] },
    { name: 'Drug', values: [3, null] },
  ]

  it('keeps a figure saved before data sets existed when the database moves to version 3', async () => {
    const indexedDB = new IDBFactory()
    const old = new Dexie('biofigure-lab', { indexedDB, IDBKeyRange })
    old.version(1).stores({ figures: 'id, updatedAt' })
    old.version(2).stores({ figures: 'id, updatedAt' })
    await old.table('figures').add({ id: 'f', name: 'Before', page: { width: 85, height: 60 }, slides: [{ id: 's', canvas: '{"objects":[1]}' }], createdAt: 1, updatedAt: 1 })
    old.close()

    store = new FigureStore({ indexedDB, IDBKeyRange })
    expect(await store.get('f')).toMatchObject({ name: 'Before', slides: [{ id: 's', canvas: '{"objects":[1]}' }] })
    expect(await store.datasets.list()).toEqual([])
    const set = await store.datasets.add('plate.csv', groups)
    expect((await store.datasets.list()).map((d) => d.id)).toEqual([set.id])
  })

  it('lists newest first, renames, duplicates as a separate copy, and deletes with a way back', async () => {
    const sets = newStore().datasets
    const first = await sets.add('First', groups)
    const second = await sets.add('Second', groups)
    expect((await sets.list()).map((d) => d.name)).toEqual(['Second', 'First'])

    await sets.rename(first.id, '  Renamed ')
    await sets.rename(second.id, '   ')
    expect((await sets.list()).map((d) => d.name)).toEqual(['Renamed', 'Second'])

    const copy = await sets.duplicate(first.id)
    expect(copy).toMatchObject({ name: 'Renamed copy', groups })
    expect(copy?.id).not.toBe(first.id)
    expect(await sets.list()).toHaveLength(3)

    const removed = await sets.remove(first.id)
    expect((await sets.list()).map((d) => d.id)).not.toContain(first.id)
    await sets.restore(removed!)
    expect(await sets.get(first.id)).toEqual(removed)
  })
})

describe('saved blocks (My blocks)', () => {
  const content = { objects: [{ type: 'Rect' }], svg: '<svg/>' }

  it('keeps blocks newest first, renames them (an empty name keeps the old one), and gives a removed one back as it was', async () => {
    const blocks = newStore().blocks
    const first = await blocks.add('Dosing', content)
    const second = await blocks.add('  Spin  ', content)
    expect(second.name).toBe('Spin')
    expect((await blocks.list()).map((b) => b.name)).toEqual(['Spin', 'Dosing'])

    await blocks.rename(first.id, 'Dosing plan')
    await blocks.rename(second.id, '   ')
    expect((await blocks.list()).map((b) => b.name)).toEqual(['Dosing plan', 'Spin'])

    const removed = await blocks.remove(second.id)
    expect((await blocks.list()).map((b) => b.id)).toEqual([first.id])
    await blocks.restore(removed!)
    expect(await blocks.list()).toHaveLength(2)
    expect((await blocks.list()).find((b) => b.id === second.id)).toEqual(removed)
  })

  it('tells listeners about every change', async () => {
    const blocks = newStore().blocks
    let heard = 0
    const stop = blocks.subscribe(() => heard++)
    const block = await blocks.add('A', content)
    await blocks.rename(block.id, 'B')
    await blocks.remove(block.id)
    stop()
    await blocks.add('C', content)
    expect(heard).toBe(3)
  })

  it('keeps a removed block marked as deleted (hidden from the list) and puts it on the upload list', async () => {
    const blocks = newStore().blocks
    const block = await blocks.add('A', content)
    const removed = await blocks.remove(block.id)
    expect(removed).toEqual(block)
    expect(await blocks.list()).toEqual([])
    expect((await blocks.getStored(block.id))?.deletedAt).toBeTypeOf('number')
    expect(await blocks.dirtyIds()).toEqual([block.id])
    expect(await blocks.remove(block.id)).toBeUndefined()
  })

  it('puts the blocks of a version 5 database on the upload list', async () => {
    const indexedDB = new IDBFactory()
    const old = new Dexie('biofigure-lab', { indexedDB, IDBKeyRange })
    old.version(5).stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name', sync: 'id, dirty', blocks: 'id, updatedAt' })
    await old.table('blocks').add({ id: 'b1', name: 'Old', objects: [], svg: '', createdAt: 1, updatedAt: 1 })
    old.close()
    store = new FigureStore({ indexedDB, IDBKeyRange })
    expect(await store.blocks.dirtyIds()).toEqual(['b1'])
  })

  it('opens a database from before saved blocks with its figures and data sets, and the blocks table works', async () => {
    const indexedDB = new IDBFactory()
    const old = new Dexie('biofigure-lab', { indexedDB, IDBKeyRange })
    old.version(4).stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name', sync: 'id, dirty' })
    await old.table('figures').add({ id: 'f1', name: 'Kept', page: { width: 85, height: 60 }, slides: [{ id: 's1' }], createdAt: 1, updatedAt: 1 })
    await old.table('datasets').add({ id: 'd1', name: 'Kept data', groups: [], createdAt: 1, updatedAt: 1 })
    old.close()

    store = new FigureStore({ indexedDB, IDBKeyRange })
    expect((await store.list()).map((figure) => figure.name)).toEqual(['Kept'])
    expect((await store.datasets.list()).map((set) => set.name)).toEqual(['Kept data'])
    expect(await store.blocks.list()).toEqual([])
    await store.blocks.add('New', content)
    expect(await store.blocks.list()).toHaveLength(1)
  })
})

describe('page sizes', () => {
  it('reads typed millimeters, also with a comma', () => {
    expect(parseMm('85')).toBe(85)
    expect(parseMm(' 85,5 ')).toBe(85.5)
    expect(parseMm('90 mm')).toBe(90)
    expect(parseMm('abc')).toBeUndefined()
    expect(parseMm('')).toBeUndefined()
  })

  it('explains sizes it refuses', () => {
    expect(mmError('85')).toBeUndefined()
    expect(mmError('')).toBe('Type a number of millimeters')
    expect(mmError('2')).toBe('At least 10 mm')
    expect(mmError('1740')).toBe('At most 1000 mm')
  })

  it('knows the presets and gives custom widths a matching height', () => {
    expect(presetFor({ width: 114, height: 80 })).toBe('one-and-half')
    expect(presetFor({ width: 114, height: 90 })).toBeUndefined()
    expect(defaultHeight(114)).toBe(80)
    expect(defaultHeight(100)).toBe(69)
  })
})

describe('one figure open in two tabs', () => {
  it('tells the other tab about a save, so it can take it before saving again', async () => {
    const indexedDB = new IDBFactory()
    const tab = () => new FigureStore({ indexedDB, IDBKeyRange })
    const first = tab()
    const second = tab()
    store = first
    const figure = await first.create({ width: 85, height: 60 })
    const heard: StoreChange[] = []
    const own: StoreChange[] = []
    first.subscribe((change) => own.push(change))
    second.subscribe((change) => heard.push(change))

    await first.save(figure.id, { slides: [{ id: 's1', canvas: '{"objects":["bottle"]}' }] })

    await vi.waitFor(() => expect(heard).toContainEqual({ id: figure.id, source: 'tab' }))
    expect((await second.get(figure.id))?.slides[0]?.canvas).toBe('{"objects":["bottle"]}')
    expect(own).toEqual([{ id: figure.id, source: 'local' }])
    second.close()
  })
})

describe('Recently deleted (BIO-124)', () => {
  const DAY = 24 * 60 * 60 * 1000
  const withClock = () => {
    let time = 1_000_000
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, () => time)
    return { store, at: (value: number) => void (time = value) }
  }

  it('lists deleted figures newest first, and restoring brings one back to the main list', async () => {
    const { store, at } = withClock()
    const first = await store.create({ width: 85, height: 60 }, 'First')
    const second = await store.create({ width: 85, height: 60 }, 'Second')
    at(2_000_000)
    await store.remove(first.id)
    at(3_000_000)
    await store.remove(second.id)
    expect((await store.listDeleted()).map((figure) => figure.name)).toEqual(['Second', 'First'])
    expect(await store.list()).toEqual([])
    await store.restore(first.id)
    expect((await store.list()).map((figure) => figure.name)).toEqual(['First'])
    expect((await store.listDeleted()).map((figure) => figure.name)).toEqual(['Second'])
  })

  it('removes figures deleted more than 30 days ago for good and keeps newer ones', async () => {
    const { store, at } = withClock()
    const old = await store.create({ width: 85, height: 60 }, 'Old')
    const recent = await store.create({ width: 85, height: 60 }, 'Recent')
    const kept = await store.create({ width: 85, height: 60 }, 'Kept')
    at(1_000_000)
    await store.remove(old.id)
    at(1_000_000 + 20 * DAY)
    await store.remove(recent.id)
    at(1_000_000 + 31 * DAY)
    expect(await store.purgeExpired()).toBe(1)
    expect((await store.listDeleted()).map((figure) => figure.name)).toEqual(['Recent'])
    expect(await store.getStored(old.id)).toBeUndefined()
    expect(await store.syncRecord(old.id)).toBeUndefined()
    expect((await store.list()).map((figure) => figure.id)).toEqual([kept.id])
  })
})

describe('figure sync bookkeeping', () => {
  const base = { version: 1, name: 'Synced', page: { width: 85, height: 60 }, deletedAt: null, slides: [] }

  it('puts every local change on the upload list', async () => {
    const figures = newStore()
    const figure = await figures.create({ width: 85, height: 60 })
    await figures.markSynced(figure.id, base, figure.updatedAt)
    expect(await figures.dirtyIds()).toEqual([])
    await figures.save(figure.id, { name: 'Renamed' })
    expect(await figures.dirtyIds()).toEqual([figure.id])
  })

  it('does not write what sync worked out when the figure was edited here since sync read it', async () => {
    const figures = newStore()
    const figure = await figures.create({ width: 85, height: 60 })
    await figures.save(figure.id, { name: 'Edited here' })
    expect(await figures.applySync({ ...figure, name: 'From server' }, base, false, figure.updatedAt)).toBe(false)
    expect((await figures.get(figure.id))?.name).toBe('Edited here')
  })

  it('keeps a figure on the upload list when it was edited while the upload ran', async () => {
    const figures = newStore()
    const figure = await figures.create({ width: 85, height: 60 })
    await figures.save(figure.id, { name: 'Edited during upload' })
    await figures.markSynced(figure.id, base, figure.updatedAt)
    expect(await figures.dirtyIds()).toEqual([figure.id])
  })

  it('refuses a save worked out before sync wrote the figure, so it cannot wipe sync’s change', async () => {
    const figures = newStore()
    const figure = await figures.create({ width: 85, height: 60 })
    const seen = figures.syncWritesOf(figure.id)
    expect(await figures.applySync({ ...figure, name: 'From server' }, base, false, figure.updatedAt)).toBe(true)
    expect(await figures.save(figure.id, { name: 'Stale save' }, seen)).toBe(false)
    expect((await figures.get(figure.id))?.name).toBe('From server')
    expect(await figures.save(figure.id, { name: 'Fresh save' }, figures.syncWritesOf(figure.id))).toBe(true)
  })
})
