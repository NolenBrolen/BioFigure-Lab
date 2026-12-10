import { t } from '@biofigure-lab/i18n'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { FigureCanvas, PictureUpload } from '../editor/FigureCanvas'
import type { FigureStore, UploadInfo } from '../editor/storage'
import { MAX_BYTES } from '@biofigure-lab/uploads/file-check'
import { isMatplotlibSvg } from '../editor/uploads/matplotlib-svg'
import { prepareUpload } from '../editor/uploads/prepare-upload'
import { refusalText } from '../editor/uploads/types'
import { forgetPicture } from '../editor/uploads/picture-cache'
import { removalOf } from '../editor/uploads/picture-logic'
import { spaceReport, type SpaceReport } from '../editor/uploads/upload-space'
import { picturesFor } from './use-pictures'

const isQuotaError = (error: unknown) => error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'ConstraintError') || (error as { name?: string } | undefined)?.name === 'QuotaExceededError'

export const toPictureUpload = (info: Pick<UploadInfo, 'id' | 'type' | 'width' | 'height' | 'name'>): PictureUpload => ({ id: info.id, type: info.type, width: info.width, height: info.height, name: info.name })

export type Uploading = { name: string; detail: string; progress: number }

export type Uploads = {
  items: UploadInfo[] | undefined
  thumbnails: Record<string, string>
  uploading: Uploading | undefined
  space: SpaceReport
  addFiles: (files: readonly File[], place?: { at?: { x: number; y: number } }) => Promise<void>
  place: (id: string) => Promise<void>
  replaceFile: (file: File) => Promise<void>
  remove: (id: string) => Promise<void>
  cancel: () => void
  importChart: (file: File, options?: { at?: { x: number; y: number }; force?: boolean }) => Promise<boolean>
}

export function useUploads(store: FigureStore, figure: FigureCanvas | null): Uploads {
  const toasts = useToast()
  const latest = useRef(toasts)
  useEffect(() => {
    latest.current = toasts
  })
  const pictures = picturesFor(store)
  const [items, setItems] = useState<UploadInfo[]>()
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState<Uploading>()
  const [space, setSpace] = useState<SpaceReport>(() => spaceReport(0, undefined, undefined))
  const run = useRef(0)
  const canceled = useRef(new Set<number>())

  const reload = useCallback(async () => {
    const list = await store.uploads.list()
    setItems(list)
    const [used, estimate] = await Promise.all([store.uploads.totalBytes(), navigator.storage?.estimate?.().catch(() => undefined)])
    setSpace(spaceReport(used, estimate?.usage, estimate?.quota))
  }, [store])

  useEffect(() => {
    void reload()
    return store.uploads.subscribe(() => void reload())
  }, [reload, store])

  useEffect(() => {
    let current = true
    for (const item of items ?? []) {
      if (thumbnails[item.id]) continue
      void pictures.urls.url(item.id).then((url) => {
        if (current && url) setThumbnails((known) => (known[item.id] ? known : { ...known, [item.id]: url }))
      })
    }
    return () => {
      current = false
    }
  }, [items, thumbnails, pictures])

  const ingest = useCallback(
    async (file: File, isCanceled: () => boolean): Promise<UploadInfo | undefined> => {
      const refused = (description: string) => latest.current.add({ title: t('uploads.notAdded', { name: file.name }), description, timeout: 8000, data: { wrap: true } })
      const result = await prepareUpload(file, file.name)
      if (isCanceled()) return undefined
      if (!result.ok) {
        refused(refusalText(result))
        return undefined
      }
      try {
        return await store.uploads.add(result.upload)
      } catch (error) {
        refused(isQuotaError(error) ? t('uploads.noRoom') : t('uploads.saveFailed'))
        return undefined
      }
    },
    [store],
  )

  const importChart = useCallback<Uploads['importChart']>(
    async (file, { at, force = false } = {}) => {
      const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)
      const failed = (description?: string) => latest.current.add({ title: t('matplotlib.notImported', { name: file.name }), description, timeout: 8000, data: { wrap: true } })
      if (!figure) return false
      if (!isSvg || file.size > MAX_BYTES) {
        if (force) failed(isSvg ? undefined : t('matplotlib.notSvg'))
        return force
      }
      const text = await file.text()
      if (!force && !isMatplotlibSvg(text)) return false
      const name = file.name.replace(/\.svg$/i, '') || t('matplotlib.chartName')
      const result = await figure.addMatplotlibChart(text, name, at)
      if (!result.ok) {
        failed(refusalText(result))
        return true
      }
      if (result.text === 'outlined') latest.current.add({ title: t('matplotlib.outlinedTitle', { name }), description: t('matplotlib.outlinedHint'), timeout: 12000, data: { wrap: true } })
      return true
    },
    [figure],
  )

  const addFiles = useCallback<Uploads['addFiles']>(
    async (files, place) => {
      const mine = ++run.current
      let placed = 0
      for (const [index, file] of files.entries()) {
        if (canceled.current.has(mine)) break
        setUploading({ name: file.name, detail: files.length > 1 ? t('uploads.addingOf', { index: index + 1, total: files.length }) : t('uploads.adding'), progress: (index + 0.5) / files.length })
        if (await importChart(file, { at: place?.at })) continue
        const info = await ingest(file, () => canceled.current.has(mine))
        if (!info) continue
        if (place && figure) await figure.addPicture(toPictureUpload(info), place.at, place.at ? placed++ : 0)
        await reload()
      }
      if (run.current === mine) setUploading(undefined)
      canceled.current.delete(mine)
    },
    [figure, importChart, ingest, reload],
  )

  const replaceFile = useCallback(
    async (file: File) => {
      setUploading({ name: file.name, detail: t('uploads.adding'), progress: 0.5 })
      const info = await ingest(file, () => false)
      setUploading(undefined)
      if (!info) return
      await figure?.replacePicture(toPictureUpload(info))
      await reload()
    },
    [figure, ingest, reload],
  )

  const place = useCallback(
    async (id: string) => {
      const info = items?.find((item) => item.id === id)
      if (info) await figure?.addPicture(toPictureUpload(info))
    },
    [figure, items],
  )

  const remove = useCallback(
    async (id: string) => {
      const row = await store.uploads.get(id)
      if (!row) return
      const used = (figure?.usesUpload(id) ?? false) || (await store.usesUpload(id))
      if (removalOf(used) === 'hide') await store.uploads.hide(id)
      else {
        await store.uploads.remove(id)
        pictures.urls.revoke(id)
        forgetPicture(id)
      }
      setThumbnails((known) => Object.fromEntries(Object.entries(known).filter(([key]) => key !== id)))
      await reload()
      const toastId = latest.current.add({
        title: t('uploads.removed'),
        description: row.name,
        actionProps: {
          children: t('uploads.undo'),
          onClick: () => {
            latest.current.close(toastId)
            void store.uploads.put(row).then(reload)
          },
        },
      })
    },
    [figure, pictures, reload, store],
  )

  const cancel = useCallback(() => {
    canceled.current.add(run.current)
    setUploading(undefined)
  }, [])

  return { items, thumbnails, uploading, space, addFiles, place, replaceFile, remove, cancel, importChart }
}
