import { MIME_OF, type UploadType } from './types'

export type PictureSource = {
  element: (id: string) => Promise<HTMLImageElement | undefined>
  file: (id: string) => Promise<{ type: UploadType; blob: Blob } | undefined>
}

let source: PictureSource | undefined
const extraSources: PictureSource[] = []
const allSources = (): PictureSource[] => (source ? [source, ...extraSources] : extraSources)
const elements = new Map<string, Promise<HTMLImageElement | undefined>>()

export function setPictureSource(next: PictureSource | undefined): void {
  source = next
  elements.clear()
  exported.clear()
}

export function addPictureSource(next: PictureSource): () => void {
  extraSources.push(next)
  elements.clear()
  exported.clear()
  return () => {
    const at = extraSources.indexOf(next)
    if (at >= 0) extraSources.splice(at, 1)
    elements.clear()
    exported.clear()
  }
}

export function pictureElement(id: string): Promise<HTMLImageElement | undefined> {
  const known = elements.get(id)
  if (known) return known
  const loading = (async () => {
    for (const each of allSources()) {
      const found = await each.element(id)
      if (found) return found
    }
    return undefined
  })().catch(() => undefined)
  elements.set(id, loading)
  void loading.then((element) => {
    if (!element && elements.get(id) === loading) elements.delete(id)
  })
  return loading
}

export const forgetPicture = (id: string): void => {
  elements.delete(id)
  exported.delete(id)
}

const loadingIds = new Set<string>()
const changeListeners = new Set<(ids: readonly string[]) => void>()

export const isPictureLoading = (id: string): boolean => loadingIds.has(id)

export function picturesChanged(ids: readonly string[]): void {
  for (const id of ids) elements.delete(id)
  changeListeners.forEach((listener) => listener(ids))
}

export function setPictureLoading(id: string, loading: boolean): void {
  if (loading === loadingIds.has(id)) return
  if (loading) loadingIds.add(id)
  else loadingIds.delete(id)
  changeListeners.forEach((listener) => listener([id]))
}

export function onPicturesChanged(listener: (ids: readonly string[]) => void): () => void {
  changeListeners.add(listener)
  return () => void changeListeners.delete(listener)
}

type ExportData = { kind: 'raster'; dataUri: string } | { kind: 'svg'; svg: string }
const exported = new Map<string, ExportData>()

function readAsDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the picture'))
    reader.readAsDataURL(blob)
  })
}

async function webpToPng(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('Could not convert the picture'))), MIME_OF.png))
  } finally {
    bitmap.close()
  }
}

export async function prepareExportData(ids: Iterable<string>): Promise<void> {
  for (const id of new Set(ids)) {
    if (exported.has(id)) continue
    let file: Awaited<ReturnType<PictureSource['file']>>
    for (const each of allSources()) {
      file ??= await each.file(id)
    }
    if (!file) continue
    if (file.type === 'svg') exported.set(id, { kind: 'svg', svg: await file.blob.text() })
    else exported.set(id, { kind: 'raster', dataUri: await readAsDataUri(file.type === 'webp' ? await webpToPng(file.blob) : file.blob) })
  }
}

export const exportedPicture = (id: string): ExportData | undefined => exported.get(id)
