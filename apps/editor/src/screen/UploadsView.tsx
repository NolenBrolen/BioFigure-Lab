import { useTranslation } from '@biofigure-lab/i18n/react'
import { UploadsPanel } from '@biofigure-lab/ui/components/uploads-panel/UploadsPanel'
import { useEffect, useRef, useState } from 'react'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import type { FigureStore } from '../editor/storage'
import { ACCEPTED_FILES, UPLOAD_DRAG_TYPE } from '../editor/uploads/picture-logic'
import { PictureProperties } from './PictureProperties'
import { picturesFor } from './use-pictures'
import type { Uploads } from './use-uploads'

type UploadsViewProps = {
  figure: FigureCanvas | null
  store: FigureStore
  uploads: Uploads
  selection?: SelectionInfo
  open: boolean
  onBack: () => void
}

export function UploadsView({ figure, store, uploads, selection, open, onBack }: UploadsViewProps) {
  const { t } = useTranslation('canvas')
  const adding = useRef<HTMLInputElement>(null)
  const replacing = useRef<HTMLInputElement>(null)
  const files = (
    <>
      <input ref={adding} type="file" hidden multiple accept={ACCEPTED_FILES} aria-label={t('uploads.view.choosePictures')} onChange={(event) => void takeFiles(event.currentTarget, (picked) => uploads.addFiles(picked))} />
      <input ref={replacing} type="file" hidden accept={ACCEPTED_FILES} aria-label={t('uploads.view.chooseReplacement')} onChange={(event) => void takeFiles(event.currentTarget, async (picked) => {
        const file = picked.at(0)
        if (file) await uploads.replaceFile(file)
      })} />
    </>
  )
  const uploadId = selection?.picture?.uploadId
  const [header, setHeader] = useState<{ id: string; src: string }>()
  useEffect(() => {
    let current = true
    if (uploadId) void picturesFor(store).urls.url(uploadId).then((src) => current && src && setHeader({ id: uploadId, src }))
    return () => {
      current = false
    }
  }, [store, uploadId])

  if (open && selection?.picture) {
    return (
      <aside aria-label={t('uploads.view.heading')} inert={selection.cropping} className={`flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable] ${selection.cropping ? 'opacity-45' : ''}`}>
        {files}
        <PictureProperties
          selection={selection}
          src={header?.id === uploadId ? header?.src : undefined}
          onBack={onBack}
          onCrop={() => figure?.startCrop()}
          onReplace={() => replacing.current?.click()}
          onResetCrop={() => figure?.resetCrop()}
          onCorners={(radius) => figure?.setPictureCorners(radius)}
          onOpacity={(opacity) => figure?.change({ opacity })}
          onResize={(change, keep) => figure?.resize(change, keep)}
        />
      </aside>
    )
  }
  return (
    <>
      {files}
      <UploadsPanel
        items={(uploads.items ?? []).map((item) => ({ id: item.id, name: item.name, src: uploads.thumbnails[item.id] }))}
        loading={uploads.items === undefined}
        uploading={uploads.uploading}
        warning={uploads.space.warning}
        spaceText={uploads.space.text}
        spaceUsed={uploads.space.bar}
        spaceLow={uploads.space.low}
        dragType={UPLOAD_DRAG_TYPE}
        onUpload={() => adding.current?.click()}
        onFiles={(dropped) => void uploads.addFiles(dropped)}
        onPlace={(id) => void uploads.place(id)}
        onRemove={(id) => void uploads.remove(id)}
        onCancelUpload={uploads.cancel}
      />
    </>
  )
}

async function takeFiles(input: HTMLInputElement, use: (files: File[]) => Promise<void>): Promise<void> {
  const picked = [...(input.files ?? [])]
  input.value = ''
  if (picked.length > 0) await use(picked)
}
