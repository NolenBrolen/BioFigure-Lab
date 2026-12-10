import { useLayoutEffect } from 'react'

import { addPictureSource, setPictureSource } from '../editor/uploads/picture-cache'
import { createPictureSource } from '../editor/uploads/picture-source'
import { UploadUrls } from '../editor/uploads/upload-urls'
import type { FigureStore } from '../editor/storage'

type Pictures = { urls: UploadUrls; source: ReturnType<typeof createPictureSource> }

const made = new WeakMap<FigureStore, Pictures>()

export function picturesFor(store: FigureStore): Pictures {
  let pictures = made.get(store)
  if (!pictures) {
    const urls = new UploadUrls(store.uploads)
    pictures = { urls, source: createPictureSource(store.uploads, urls) }
    made.set(store, pictures)
  }
  return pictures
}

export function usePictureSource(store: FigureStore): void {
  useLayoutEffect(() => {
    const { source } = picturesFor(store)
    setPictureSource(source)
    return () => {
      setPictureSource(undefined)
      source.dispose()
    }
  }, [store])
}

export function useExtraPictureSource(store: FigureStore): void {
  useLayoutEffect(() => addPictureSource(picturesFor(store).source), [store])
}
