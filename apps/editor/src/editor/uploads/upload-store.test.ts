import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FigureStore } from '../storage'
import type { Upload } from './types'
import { UploadUrls } from './upload-urls'

let clock = 1000
let store: FigureStore
const newStore = () => {
  store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, () => (clock += 1))
  return store
}
afterEach(() => store.close())

const upload = (id: string, over: Partial<Upload> = {}): Upload => ({
  id,
  name: `${id}.png`,
  type: 'png',
  width: 4,
  height: 4,
  size: 10,
  blob: new Blob(['0123456789'], { type: 'image/png' }),
  ...over,
})

describe('uploaded pictures in the browser database', () => {
  it('keeps one row for the same picture added twice, with the newer name and date', async () => {
    const { uploads } = newStore()
    const first = await uploads.add(upload('aaa', { name: 'old.png' }))
    const second = await uploads.add(upload('aaa', { name: 'new.png' }))
    expect(await uploads.list()).toHaveLength(1)
    expect(second).toMatchObject({ id: 'aaa', name: 'new.png' })
    expect(second.addedAt).toBeGreaterThan(first.addedAt)
    expect(await uploads.totalBytes()).toBe(10)
  })

  it('lists newest first without the files, and gives a picture back with them', async () => {
    const { uploads } = newStore()
    await uploads.add(upload('one'))
    await uploads.add(upload('two', { size: 14, preview: new Blob(['abcd'], { type: 'image/webp' }) }))
    const list = await uploads.list()
    expect(list.map((row) => row.id)).toEqual(['two', 'one'])
    expect(list[0]).toMatchObject({ hasPreview: true })
    expect(list[0]).not.toHaveProperty('blob')
    expect((await uploads.get('one'))?.blob.size).toBe(10)
    expect(await uploads.totalBytes()).toBe(10 + 14 + 4)
    await uploads.remove('one')
    expect(await uploads.get('one')).toBeUndefined()
    expect(await uploads.totalBytes()).toBe(18)
  })

  it('hands out one web address per picture (the preview when there is one) and frees it on remove', async () => {
    const { uploads } = newStore()
    await uploads.add(upload('big', { preview: new Blob(['abcd'], { type: 'image/webp' }) }))
    await uploads.add(upload('plain'))
    const made: Blob[] = []
    const maker = { createObjectURL: vi.fn((blob: Blob) => `blob:${made.push(blob)}`), revokeObjectURL: vi.fn() }
    const urls = new UploadUrls(uploads, maker)

    const [first, again] = await Promise.all([urls.url('big'), urls.url('big')])
    expect(first).toBe(again)
    expect(await urls.url('big')).toBe(first)
    expect(made.find((blob) => blob.type === 'image/webp')).toBeDefined()
    await urls.url('plain')
    expect(await urls.url('missing')).toBeUndefined()

    await urls.remove('big')
    expect(maker.revokeObjectURL).toHaveBeenCalledWith(first)
    expect(await uploads.get('big')).toBeUndefined()
  })

  it('hides a picture a figure still uses (its files stay) and brings a removed one back with Undo', async () => {
    const { uploads } = newStore()
    await uploads.add(upload('keep'))
    await uploads.add(upload('gone'))
    await uploads.hide('keep')
    expect((await uploads.list()).map((row) => row.id)).toEqual(['gone'])
    expect((await uploads.get('keep'))?.blob.size).toBe(10)
    expect(await uploads.totalBytes()).toBe(20)
    // Adding the same picture again shows it in the list again.
    await uploads.add(upload('keep'))
    expect((await uploads.list()).map((row) => row.id)).toEqual(['keep', 'gone'])
    const row = (await uploads.get('gone'))!
    await uploads.remove('gone')
    await uploads.put(row)
    expect((await uploads.get('gone'))?.name).toBe('gone.png')
  })

  it('knows whether a figure or a saved block still points at an upload', async () => {
    const figures = newStore()
    const hash = 'f'.repeat(64)
    expect(await figures.usesUpload(hash)).toBe(false)
    const figure = await figures.create({ width: 180, height: 120 }, 'With a picture', { canvas: JSON.stringify({ objects: [{ type: 'Picture', uploadId: hash }] }), thumbnail: undefined })
    expect(await figures.usesUpload(hash)).toBe(true)
    // Also while it sits in Recently deleted: Undo of the delete must find its picture.
    await figures.remove(figure.id)
    expect(await figures.usesUpload(hash)).toBe(true)
    expect(await figures.usesUpload('0'.repeat(64))).toBe(false)
    await figures.blocks.add('Block', { objects: [{ type: 'Picture', uploadId: '1'.repeat(64) }], svg: '' })
    expect(await figures.usesUpload('1'.repeat(64))).toBe(true)
  })
})

describe('pictures fetched from the server', () => {
  it('keeps the files already here and never overwrites a stored picture', async () => {
    const { uploads } = newStore()
    await uploads.add(upload('aaa', { name: 'mine.png' }))
    await uploads.putFetched(upload('aaa', { name: 'theirs.png' }), { name: 'theirs.png', hidden: false, addedAt: 5 })
    expect(await uploads.list()).toMatchObject([{ id: 'aaa', name: 'mine.png' }])
  })

  it('stores a picture that came with a shared figure hidden and marked shared, not on the account list', async () => {
    const { uploads } = newStore()
    await uploads.putFetched(upload('bbb'))
    expect(await uploads.list()).toEqual([])
    expect(await uploads.get('bbb')).toMatchObject({ hidden: true, shared: true })
  })

  it('stores a picture from the account list with the server’s name and hidden mark', async () => {
    const { uploads } = newStore()
    await uploads.putFetched(upload('ccc'), { name: 'Server name.png', hidden: false, addedAt: 7 })
    expect(await uploads.list()).toMatchObject([{ id: 'ccc', name: 'Server name.png', addedAt: 7 }])
    expect(await uploads.get('ccc')).toMatchObject({ server: { name: 'Server name.png', hidden: false } })
  })
})
