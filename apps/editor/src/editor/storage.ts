import { t } from '@biofigure-lab/i18n'
import { KEEP_DAYS } from '@biofigure-lab/figures'
import { Dexie, type DexieOptions, type EntityTable } from 'dexie'

import type { ChartGroup } from './chart-model'
import { cleanPage, DEFAULT_PAGE, type PageMm } from './page-size'
import { newId } from './new-id'
import type { Upload } from './uploads/types'

export type Slide = {
  id: string
  canvas?: string
  thumbnail?: string
  clashCopy?: boolean
  clashFrom?: string
}

export type Figure = {
  id: string
  name: string
  page: PageMm
  slides: Slide[]
  canvas?: string
  thumbnail?: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
  access?: FigureAccess
}

export type FigurePerson = { id: string | null; name: string; email: string; image: string | null }

export type FigureAccess = { role: 'owner' | 'edit' | 'view'; owner: FigurePerson; shared: (FigurePerson & { role: 'view' | 'edit' })[] }

export type DataSet = {
  id: string
  name: string
  groups: ChartGroup[]
  createdAt: number
  updatedAt: number
}

export type SavedBlock = {
  id: string
  name: string
  objects: object[]
  svg: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export type StoredUpload = Upload & {
  addedAt: number
  hidden?: boolean
  shared?: boolean
  server?: { name: string; hidden: boolean }
}

export type UploadInfo = Omit<StoredUpload, 'blob' | 'preview'> & { hasPreview: boolean }

export type BlockSyncBase = { version: number; name: string; deletedAt: number | null; hash: string }

export type BlockSyncRecord = { id: string; dirty: 0 | 1; base?: BlockSyncBase }

export type SyncBase = {
  version: number
  name: string
  page: PageMm
  deletedAt: number | null
  slides: { id: string; hash: string }[]
}

export type SyncRecord = { id: string; dirty: 0 | 1; base?: SyncBase }

export type StoreChange = { id: string; source: 'local' | 'sync' | 'tab' }

export type FigureChanges = Partial<Pick<Figure, 'name' | 'page' | 'slides' | 'thumbnail'>>

export const DEFAULT_NAME = 'Untitled figure'

export const defaultName = (): string => t('defaults.figure', { ns: 'canvas' })

export const OLD_KEY = 'biofigure-lab:figure'
export const OLD_BACKUP_KEY = 'biofigure-lab:figure-before-move'
const OLD_FIGURE_ID = 'first-figure'
const LEGACY_PAGE = DEFAULT_PAGE

class FigureDatabase extends Dexie {
  figures!: EntityTable<Figure, 'id'>
  datasets!: EntityTable<DataSet, 'id'>
  sync!: EntityTable<SyncRecord, 'id'>
  blocks!: EntityTable<SavedBlock, 'id'>
  blockSync!: EntityTable<BlockSyncRecord, 'id'>
  uploads!: EntityTable<StoredUpload, 'id'>
  uploadRemovals!: EntityTable<{ id: string }, 'id'>

  constructor(name: string, options?: DexieOptions) {
    super(name, options)
    // Bump the version (and add an upgrade step) whenever the stored shape changes.
    this.version(1).stores({ figures: 'id, updatedAt' })
    this.version(2)
      .stores({ figures: 'id, updatedAt' })
      .upgrade((tx) =>
        tx
          .table<Figure>('figures')
          .toCollection()
          .modify((figure) => {
            figure.slides ??= [oneSlide(figure.canvas, figure.thumbnail)]
          }),
      )
    this.version(3).stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name' })
    this.version(4)
      .stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name', sync: 'id, dirty' })
      .upgrade(async (tx) => {
        const ids = (await tx.table<Figure>('figures').toCollection().primaryKeys()) as string[]
        await tx.table<SyncRecord>('sync').bulkPut(ids.map((id) => ({ id, dirty: 1 as const })))
      })
    this.version(5).stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name', sync: 'id, dirty', blocks: 'id, updatedAt' })
    this.version(6)
      .stores({ figures: 'id, updatedAt', datasets: 'id, updatedAt, name', sync: 'id, dirty', blocks: 'id, updatedAt', blockSync: 'id, dirty' })
      .upgrade(async (tx) => {
        const ids = (await tx.table<SavedBlock>('blocks').toCollection().primaryKeys()) as string[]
        await tx.table<BlockSyncRecord>('blockSync').bulkPut(ids.map((id) => ({ id, dirty: 1 as const })))
      })
    this.version(7).stores({
      figures: 'id, updatedAt',
      datasets: 'id, updatedAt, name',
      sync: 'id, dirty',
      blocks: 'id, updatedAt',
      blockSync: 'id, dirty',
      uploads: 'id, addedAt',
    })
    this.version(8).stores({
      figures: 'id, updatedAt',
      datasets: 'id, updatedAt, name',
      sync: 'id, dirty',
      blocks: 'id, updatedAt',
      blockSync: 'id, dirty',
      uploads: 'id, addedAt',
      uploadRemovals: 'id',
    })
  }
}

export class UploadStore {
  private readonly db: FigureDatabase
  private readonly now: () => number

  constructor(db: FigureDatabase, now: () => number) {
    this.db = db
    this.now = now
  }

  async add(upload: Upload): Promise<UploadInfo> {
    const stored = await this.db.transaction('rw', [this.db.uploads, this.db.uploadRemovals], async () => {
      const addedAt = this.now()
      await this.db.uploadRemovals.delete(upload.id)
      if (await this.db.uploads.get(upload.id)) {
        await this.db.uploads.update(upload.id, { name: upload.name, addedAt, hidden: false, shared: false })
      } else {
        await this.db.uploads.add({ ...upload, addedAt })
      }
      return (await this.db.uploads.get(upload.id))!
    })
    return info(stored)
  }

  async get(id: string): Promise<StoredUpload | undefined> {
    return this.db.uploads.get(id)
  }

  async list(): Promise<UploadInfo[]> {
    return (await this.db.uploads.orderBy('addedAt').reverse().toArray()).filter((row) => !row.hidden).map(info)
  }

  async remove(id: string): Promise<void> {
    await this.db.transaction('rw', [this.db.uploads, this.db.uploadRemovals], async () => {
      const row = await this.db.uploads.get(id)
      await this.db.uploads.delete(id)
      if (row?.server) await this.db.uploadRemovals.put({ id })
    })
  }

  async hide(id: string): Promise<void> {
    await this.db.uploads.update(id, { hidden: true })
  }

  async put(row: StoredUpload): Promise<void> {
    await this.db.transaction('rw', [this.db.uploads, this.db.uploadRemovals], async () => {
      await this.db.uploads.put(row)
      await this.db.uploadRemovals.delete(row.id)
    })
  }

  async has(id: string): Promise<boolean> {
    return (await this.db.uploads.get(id)) !== undefined
  }

  async allIds(): Promise<string[]> {
    return this.db.uploads.toCollection().primaryKeys()
  }

  async unsyncedIds(): Promise<string[]> {
    const ids: string[] = []
    await this.db.uploads.each((row) => {
      if (row.shared) return
      if (!row.server || row.server.name !== row.name || row.server.hidden !== (row.hidden === true)) ids.push(row.id)
    })
    return ids
  }

  async removedIds(): Promise<string[]> {
    return this.db.uploadRemovals.toCollection().primaryKeys()
  }

  async forgetRemoved(id: string): Promise<void> {
    await this.db.uploadRemovals.delete(id)
  }

  async markSynced(id: string, state: { name: string; hidden: boolean }): Promise<void> {
    await this.db.uploads.update(id, { server: state, shared: false })
  }

  async clearServer(id: string): Promise<void> {
    await this.db.uploads.update(id, { server: undefined })
  }

  async dropLocal(id: string): Promise<void> {
    await this.db.uploads.delete(id)
    this.notify()
  }

  async takeServerState(id: string, state: { name: string; hidden: boolean }): Promise<void> {
    await this.db.uploads.update(id, { name: state.name, hidden: state.hidden, shared: false, server: state })
    this.notify()
  }

  async markShared(id: string): Promise<void> {
    await this.db.uploads.update(id, { shared: true, hidden: true, server: undefined })
    this.notify()
  }

  private readonly listeners = new Set<() => void>()

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener())
  }

  async putFetched(upload: Upload, list?: { name: string; hidden: boolean; addedAt: number }): Promise<void> {
    await this.db.transaction('rw', this.db.uploads, async () => {
      if (await this.db.uploads.get(upload.id)) return
      await this.db.uploads.add(
        list
          ? { ...upload, name: list.name, addedAt: list.addedAt, hidden: list.hidden, server: { name: list.name, hidden: list.hidden } }
          : { ...upload, addedAt: this.now(), hidden: true, shared: true },
      )
    })
    this.notify()
  }

  async totalBytes(): Promise<number> {
    let total = 0
    await this.db.uploads.each((row) => {
      total += row.size + (row.preview?.size ?? 0)
    })
    return total
  }
}

function info(row: StoredUpload): UploadInfo {
  return { id: row.id, name: row.name, type: row.type, width: row.width, height: row.height, size: row.size, addedAt: row.addedAt, hasPreview: row.preview !== undefined }
}

export class SavedBlockStore {
  private readonly db: FigureDatabase
  private readonly now: () => number
  private readonly listeners = new Set<(change: StoreChange) => void>()

  constructor(db: FigureDatabase, now: () => number) {
    this.db = db
    this.now = now
  }

  subscribe(listener: (change: StoreChange) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(change: StoreChange): void {
    for (const listener of this.listeners) listener(change)
  }

  private async changeLocally(id: string, write: () => Promise<unknown>): Promise<void> {
    await this.db.transaction('rw', this.db.blocks, this.db.blockSync, async () => {
      await write()
      const record = await this.db.blockSync.get(id)
      await this.db.blockSync.put({ ...record, id, dirty: 1 })
    })
    this.emit({ id, source: 'local' })
  }

  async list(): Promise<SavedBlock[]> {
    return this.db.blocks
      .orderBy('updatedAt')
      .reverse()
      .filter((block) => block.deletedAt === undefined)
      .toArray()
  }

  async add(name: string, content: Pick<SavedBlock, 'objects' | 'svg'>): Promise<SavedBlock> {
    const time = this.now()
    const block: SavedBlock = { id: newId(), name: name.trim() || t('defaults.block', { ns: 'canvas' }), objects: content.objects, svg: content.svg, createdAt: time, updatedAt: time }
    await this.changeLocally(block.id, () => this.db.blocks.add(block))
    return block
  }

  async addCopy(block: SavedBlock): Promise<SavedBlock> {
    const copy: SavedBlock = { id: newId(), name: block.name, objects: block.objects, svg: block.svg, createdAt: block.createdAt, updatedAt: block.updatedAt }
    await this.changeLocally(copy.id, () => this.db.blocks.add(copy))
    return copy
  }

  async rename(id: string, name: string): Promise<void> {
    const trimmed = name.trim()
    if (!trimmed) return
    await this.changeLocally(id, () => this.db.blocks.update(id, { name: trimmed, updatedAt: this.now() }))
  }

  async remove(id: string): Promise<SavedBlock | undefined> {
    const block = await this.db.blocks.get(id)
    if (!block || block.deletedAt !== undefined) return undefined
    await this.changeLocally(id, () => this.db.blocks.update(id, { deletedAt: this.now() }))
    return block
  }

  async restore(block: SavedBlock): Promise<void> {
    const alive: SavedBlock = { ...block }
    delete alive.deletedAt
    await this.changeLocally(block.id, () => this.db.blocks.put(alive))
  }

  async getStored(id: string): Promise<SavedBlock | undefined> {
    return this.db.blocks.get(id)
  }

  async syncRecord(id: string): Promise<BlockSyncRecord | undefined> {
    return this.db.blockSync.get(id)
  }

  async allIds(): Promise<string[]> {
    return this.db.blocks.toCollection().primaryKeys()
  }

  async dirtyIds(): Promise<string[]> {
    return this.db.blockSync.where('dirty').equals(1).primaryKeys()
  }

  async applySync(block: SavedBlock, base: BlockSyncBase, dirty: boolean, readAt: string | undefined): Promise<boolean> {
    const written = await this.db.transaction('rw', this.db.blocks, this.db.blockSync, async () => {
      const now = await this.db.blocks.get(block.id)
      if ((now && blockStamp(now)) !== readAt) return false
      await this.db.blocks.put(block)
      await this.db.blockSync.put({ id: block.id, dirty: dirty ? 1 : 0, base })
      return true
    })
    if (written) this.emit({ id: block.id, source: 'sync' })
    return written
  }

  async markSynced(id: string, base: BlockSyncBase, readAt: string): Promise<void> {
    await this.db.transaction('rw', this.db.blocks, this.db.blockSync, async () => {
      const now = await this.db.blocks.get(id)
      await this.db.blockSync.put({ id, base, dirty: now && blockStamp(now) === readAt ? 0 : 1 })
    })
  }

  async discard(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.blocks, this.db.blockSync, async () => {
      await this.db.blocks.delete(id)
      await this.db.blockSync.delete(id)
    })
    this.emit({ id, source: 'sync' })
  }

  async resetSync(id: string): Promise<void> {
    await this.db.blockSync.put({ id, dirty: 1 })
  }
}

export const blockStamp = (block: SavedBlock): string => JSON.stringify([block.name, block.updatedAt, block.deletedAt ?? null])

export class DatasetStore {
  private readonly db: FigureDatabase
  private readonly now: () => number

  constructor(db: FigureDatabase, now: () => number) {
    this.db = db
    this.now = now
  }

  async list(): Promise<DataSet[]> {
    return this.db.datasets.orderBy('updatedAt').reverse().toArray()
  }

  async get(id: string): Promise<DataSet | undefined> {
    return this.db.datasets.get(id)
  }

  async add(name: string, groups: ChartGroup[]): Promise<DataSet> {
    const time = this.now()
    const set: DataSet = { id: newId(), name: name.trim() || t('defaults.data', { ns: 'canvas' }), groups, createdAt: time, updatedAt: time }
    await this.db.datasets.add(set)
    return set
  }

  async rename(id: string, name: string): Promise<void> {
    const trimmed = name.trim()
    if (trimmed) await this.db.datasets.update(id, { name: trimmed, updatedAt: this.now() })
  }

  async duplicate(id: string): Promise<DataSet | undefined> {
    const original = await this.db.datasets.get(id)
    if (!original) return undefined
    const time = this.now()
    const copy: DataSet = { ...original, id: newId(), name: `${original.name} copy`, groups: original.groups.map((g) => ({ ...g, values: [...g.values] })), createdAt: time, updatedAt: time }
    await this.db.datasets.add(copy)
    return copy
  }

  async remove(id: string): Promise<DataSet | undefined> {
    const set = await this.db.datasets.get(id)
    await this.db.datasets.delete(id)
    return set
  }

  async restore(set: DataSet): Promise<void> {
    await this.db.datasets.put(set)
  }
}

export class FigureStore {
  private readonly db: FigureDatabase
  private readonly now: () => number
  readonly datasets: DatasetStore
  readonly blocks: SavedBlockStore
  readonly uploads: UploadStore
  private readonly listeners = new Set<(change: StoreChange) => void>()
  private readonly tabs: BroadcastChannel | undefined

  constructor(options?: DexieOptions, now: () => number = Date.now, name = 'biofigure-lab') {
    this.db = new FigureDatabase(name, options)
    if (typeof BroadcastChannel !== 'undefined') {
      this.tabs = new BroadcastChannel(`${name}:figures`)
      this.tabs.onmessage = (event: MessageEvent<string>) => this.notify({ id: event.data, source: 'tab' })
      // Tests run in Node, where an open channel keeps the process alive.
      ;(this.tabs as { unref?: () => void }).unref?.()
    }
    this.now = now
    this.datasets = new DatasetStore(this.db, now)
    this.blocks = new SavedBlockStore(this.db, now)
    this.uploads = new UploadStore(this.db, now)
  }

  async usesUpload(id: string): Promise<boolean> {
    const mentions = (value: unknown) => typeof value === 'string' && value.includes(id)
    let used = false
    await this.db.figures.each((figure) => {
      if (used) return
      used = figure.slides?.some((slide) => mentions(slide.canvas)) === true || mentions((figure as { canvas?: unknown }).canvas)
    })
    if (used) return true
    await this.db.blocks.each((block) => {
      if (!used && JSON.stringify(block.objects).includes(id)) used = true
    })
    return used
  }

  async list(): Promise<Figure[]> {
    const all = await this.db.figures.orderBy('updatedAt').reverse().toArray()
    return all.filter((figure) => figure.deletedAt === undefined).map(clean)
  }

  async get(id: string): Promise<Figure | undefined> {
    const figure = await this.db.figures.get(id)
    return figure && figure.deletedAt === undefined ? clean(figure) : undefined
  }

  async create(page: PageMm, name = defaultName(), initialSlide?: Pick<Slide, 'canvas' | 'thumbnail'>): Promise<Figure> {
    const time = this.now()
    const figure: Figure = {
      id: newId(),
      name,
      page,
      slides: [oneSlide(initialSlide?.canvas, initialSlide?.thumbnail)],
      ...(initialSlide?.thumbnail && { thumbnail: initialSlide.thumbnail }),
      createdAt: time,
      updatedAt: time,
    }
    await this.changeLocally(figure.id, () => this.db.figures.add(figure))
    return figure
  }

  async createFrom(file: Pick<Figure, 'name' | 'page' | 'slides' | 'thumbnail'>, id = newId()): Promise<Figure> {
    const existing = await this.db.figures.get(id)
    if (existing) return clean(existing)
    const time = this.now()
    const slides = file.slides.length > 0 ? file.slides.map((slide) => ({ ...slide, id: newId() })) : [oneSlide()]
    const figure: Figure = { id, name: file.name, page: file.page, slides, thumbnail: file.thumbnail, createdAt: time, updatedAt: time }
    await this.changeLocally(id, () => this.db.figures.add(figure))
    return figure
  }

  async save(id: string, changes: FigureChanges, seenSyncWrites?: number): Promise<boolean> {
    const current = seenSyncWrites === undefined ? undefined : () => this.syncWritesOf(id) === seenSyncWrites
    return this.changeLocally(id, () => this.db.figures.update(id, { ...changes, updatedAt: this.now() }), current)
  }

  async remove(id: string): Promise<void> {
    await this.changeLocally(id, () => this.db.figures.update(id, { deletedAt: this.now() }))
  }

  async restore(id: string): Promise<void> {
    // Writing `undefined` removes the field.
    await this.changeLocally(id, () => this.db.figures.update(id, { deletedAt: undefined }))
  }

  async listDeleted(): Promise<Figure[]> {
    const all = await this.db.figures.toArray()
    return all
      .filter((figure) => figure.deletedAt !== undefined)
      .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
      .map(clean)
  }

  async purgeExpired(): Promise<number> {
    const cutoff = this.now() - KEEP_DAYS * 24 * 60 * 60 * 1000
    const gone = (await this.db.figures.toArray()).filter((figure) => figure.deletedAt !== undefined && figure.deletedAt < cutoff)
    for (const figure of gone) await this.discard(figure.id)
    return gone.length
  }

  subscribe(listener: (change: StoreChange) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(change: StoreChange) {
    this.notify(change)
    this.tabs?.postMessage(change.id)
  }

  private notify(change: StoreChange) {
    for (const listener of this.listeners) listener(change)
  }

  private async changeLocally(id: string, write: () => Promise<unknown>, still?: () => boolean): Promise<boolean> {
    const done = await this.db.transaction('rw', this.db.figures, this.db.sync, async () => {
      // Read first: the code here starts at once, but reads wait for a write already under way (sync's) to finish.
      const record = await this.db.sync.get(id)
      if (still && !still()) return false
      await write()
      await this.db.sync.put({ ...record, id, dirty: 1 })
      return true
    })
    if (done) this.emit({ id, source: 'local' })
    return done
  }

  private readonly syncWrites = new Map<string, number>()

  syncWritesOf(id: string): number {
    return this.syncWrites.get(id) ?? 0
  }

  async getStored(id: string): Promise<Figure | undefined> {
    const figure = await this.db.figures.get(id)
    return figure && clean(figure)
  }

  async syncRecord(id: string): Promise<SyncRecord | undefined> {
    return this.db.sync.get(id)
  }

  async allIds(): Promise<string[]> {
    return this.db.figures.toCollection().primaryKeys()
  }

  async dirtyIds(): Promise<string[]> {
    return this.db.sync.where('dirty').equals(1).primaryKeys()
  }

  async applySync(figure: Figure, base: SyncBase, dirty: boolean, readAt: number | undefined): Promise<boolean> {
    const written = await this.db.transaction('rw', this.db.figures, this.db.sync, async () => {
      const now = await this.db.figures.get(figure.id)
      if (now?.updatedAt !== readAt) return false
      this.syncWrites.set(figure.id, this.syncWritesOf(figure.id) + 1)
      await this.db.figures.put(figure)
      await this.db.sync.put({ id: figure.id, dirty: dirty ? 1 : 0, base })
      return true
    })
    if (written) this.emit({ id: figure.id, source: 'sync' })
    return written
  }

  async setAccess(id: string, access: FigureAccess): Promise<void> {
    const changed = await this.db.transaction('rw', this.db.figures, async () => {
      const figure = await this.db.figures.get(id)
      if (!figure || JSON.stringify(figure.access) === JSON.stringify(access)) return false
      await this.db.figures.update(id, { access })
      return true
    })
    if (changed) this.emit({ id, source: 'sync' })
  }

  async markSynced(id: string, base: SyncBase, readAt: number): Promise<void> {
    await this.db.transaction('rw', this.db.figures, this.db.sync, async () => {
      const now = await this.db.figures.get(id)
      await this.db.sync.put({ id, base, dirty: now?.updatedAt === readAt ? 0 : 1 })
    })
  }

  async discard(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.figures, this.db.sync, async () => {
      await this.db.figures.delete(id)
      await this.db.sync.delete(id)
    })
    this.emit({ id, source: 'sync' })
  }

  async resetSync(id: string): Promise<void> {
    await this.db.sync.put({ id, dirty: 1 })
  }

  async moveOldFigure(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined = globalThis.localStorage): Promise<void> {
    let raw: string | null | undefined
    try {
      raw = storage?.getItem(OLD_KEY)
    } catch {
      return
    }
    if (!raw || !storage) return
    let old: { name?: unknown; canvas?: unknown }
    try {
      old = JSON.parse(raw) as typeof old
    } catch {
      old = {}
    }
    const time = this.now()
    if (!(await this.db.figures.get(OLD_FIGURE_ID))) {
      await this.db.figures.put({
        id: OLD_FIGURE_ID,
        name: typeof old.name === 'string' && old.name.trim() ? old.name : defaultName(),
        page: LEGACY_PAGE,
        slides: [oneSlide(typeof old.canvas === 'string' ? old.canvas : undefined)],
        createdAt: time,
        updatedAt: time,
      })
    }
    try {
      storage.setItem(OLD_BACKUP_KEY, raw)
      storage.removeItem(OLD_KEY)
    } catch {
      // Couldn't tidy up; the fixed id stops it being moved twice.
    }
  }

  close(): void {
    this.tabs?.close()
    this.db.close()
  }
}

export function oneSlide(canvas?: string, thumbnail?: string): Slide {
  return { id: newId(), canvas, thumbnail }
}

function clean(figure: Figure): Figure {
  const slides = Array.isArray(figure.slides) && figure.slides.length > 0 ? figure.slides : [oneSlide(figure.canvas, figure.thumbnail)]
  return { ...figure, name: figure.name.trim() ? figure.name : defaultName(), page: cleanPage(figure.page), slides }
}
