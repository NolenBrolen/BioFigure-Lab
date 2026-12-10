import { useTranslation } from '@biofigure-lab/i18n/react'
import { Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { FigureCanvas } from '../editor/FigureCanvas'

type VersionPreviewProps = {
  page: { width: number; height: number }
  zoom: number
  canvas: string | undefined
  label: string
}

export function VersionPreview({ page, zoom, canvas, label }: VersionPreviewProps) {
  const { t } = useTranslation()
  const back = t('versionPreview.back')
  const host = useRef<HTMLDivElement>(null)
  const [figure, setFigure] = useState<FigureCanvas | null>(null)

  useEffect(() => {
    const element = document.createElement('canvas')
    host.current?.append(element)
    const made = new FigureCanvas(element, page)
    setFigure(made)
    return () => {
      setFigure(null)
      void made.dispose().then(() => element.remove())
    }
    // One canvas while the preview is open; the page size can't change meanwhile (the editor's own canvas is covered).
  }, [])

  useEffect(() => {
    if (figure) void figure.showSlide(canvas).then(() => figure.setZoom(zoom))
  }, [figure, canvas, zoom])

  return (
    <div className="absolute inset-0 z-20 flex overflow-auto bg-canvas" aria-label={`${t('versionPreview.label', { label })} · ${back}`} role="img">
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-full bg-foreground/85 px-2.5 py-1 text-xs text-background">
        <Clock className="size-3.5" aria-hidden="true" /> {label} · {back}
      </div>
      <div className="relative m-auto flex flex-col gap-2 p-12 pb-16">
        <div className="h-6" aria-hidden="true" />
        <div ref={host} className="bg-page shadow-(--elevation-page) dark:brightness-(--page-dim)" />
        <div className="absolute inset-0" aria-hidden="true" />
      </div>
    </div>
  )
}
