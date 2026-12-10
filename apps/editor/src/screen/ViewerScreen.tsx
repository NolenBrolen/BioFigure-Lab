import { usableDpi } from '@biofigure-lab/export/sizing'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { SlideStrip } from '@biofigure-lab/ui/components/slide-strip/SlideStrip'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { ChevronLeft, Copy, Download, Eye } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { FigureCanvas } from '../editor/FigureCanvas'
import { letterContexts } from '../editor/panel-letters'
import type { Figure, FigureStore } from '../editor/storage'
import { actionForKey } from '../editor/shortcuts'
import { fitZoom, mmToPx, nextZoom } from '../editor/units'
import { ExportDialog } from './ExportDialog'
import { useExportSettings } from './export-settings'
import { site } from '../site/site'
import { useCanvasNavigation, TEXT_FIELDS, zoomKeeping } from './useCanvasNavigation'
import { useExport } from './useExport'
import { ZoomControls } from './ZoomControls'

type ViewerScreenProps = {
  figure: Figure
  store: FigureStore
  onBack: () => void
  onOpen: (id: string) => void
  copyStore?: FigureStore
}

export function ViewerScreen({ figure, store, onBack, onOpen, copyStore = store }: ViewerScreenProps) {
  const { t } = useTranslation()
  const toasts = useToast()
  const width = mmToPx(figure.page.width)
  const height = mmToPx(figure.page.height)
  const page = useMemo(() => ({ width, height }), [width, height])
  const host = useRef<HTMLDivElement>(null)
  const space = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const fitted = useRef(true)
  const [zoom, setZoom] = useState(1)
  const [canvas, setCanvas] = useState<FigureCanvas | null>(null)
  const [currentId, setCurrentId] = useState(figure.slides[0]?.id ?? '')
  const [exportOpen, setExportOpen] = useState(false)
  const [exportAll, setExportAll] = useState(false)
  const [chosen, setSettings] = useExportSettings()
  const startExport = useExport()
  const current = figure.slides.find((slide) => slide.id === currentId) ?? figure.slides[0]
  const index = current ? figure.slides.indexOf(current) : 0
  const saved = current?.canvas
  const letters = letterContexts(figure.slides.map((each) => each.canvas)).at(index)
  const lettersKey = JSON.stringify(letters)

  useEffect(() => {
    const element = document.createElement('canvas')
    host.current?.append(element)
    const made = new FigureCanvas(element, page)
    setCanvas(made)
    return () => {
      setCanvas(null)
      void made.dispose().then(() => element.remove())
    }
  }, [page])

  useEffect(() => canvas?.subscribe((state) => setZoom(state.zoom)), [canvas])

  const fitNow = useCallback(() => {
    const box = space.current
    const inner = frame.current
    const hostBox = host.current
    if (!canvas || !box || !inner || !hostBox) return
    const around = { width: inner.offsetWidth - hostBox.offsetWidth, height: inner.offsetHeight - hostBox.offsetHeight }
    canvas.setZoom(fitZoom(page, { width: box.offsetWidth - around.width, height: box.offsetHeight - around.height }, 0))
  }, [canvas, page])
  const fit = useCallback(() => {
    if (fitted.current) fitNow()
  }, [fitNow])
  const fitPage = () => {
    fitted.current = true
    fitNow()
  }
  const zoomStep = (direction: 'in' | 'out') => {
    if (!canvas) return
    fitted.current = false
    canvas.setZoom(nextZoom(canvas.zoom, direction))
  }
  useEffect(() => {
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [fit])

  useCanvasNavigation(space, host, canvas)
  useEffect(() => {
    const scroller = space.current
    if (!scroller) return
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) fitted.current = false
    }
    scroller.addEventListener('wheel', onWheel, { capture: true, passive: true })
    return () => scroller.removeEventListener('wheel', onWheel, { capture: true })
  }, [])

  useEffect(() => {
    if (!canvas || exportOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest(TEXT_FIELDS)) return
      const action = actionForKey(event)
      if (action?.type !== 'zoom-in' && action?.type !== 'zoom-out' && action?.type !== 'zoom-fit' && action?.type !== 'zoom-actual') return
      event.preventDefault()
      if (action.type === 'zoom-fit') return fitPage()
      fitted.current = false
      if (action.type === 'zoom-in') return canvas.setZoom(nextZoom(canvas.zoom, 'in'))
      if (action.type === 'zoom-out') return canvas.setZoom(nextZoom(canvas.zoom, 'out'))
      const scroller = space.current
      const hostBox = host.current
      if (!scroller || !hostBox) return canvas.setZoom(1)
      const view = scroller.getBoundingClientRect()
      zoomKeeping(canvas, scroller, hostBox, 1, { x: view.left + view.width / 2, y: view.top + view.height / 2 })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  useEffect(() => {
    if (canvas) void canvas.showSlide(saved, undefined, letters).then(fit)
    // `lettersKey` stands for `letters`, which is a new object on every render.
  }, [canvas, saved, lettersKey, fit])

  const [copying, setCopying] = useState(false)
  const makeCopy = () => {
    setCopying(true)
    void copyStore.createFrom({ name: t('defaults.copyOf', { name: figure.name }), page: figure.page, slides: figure.slides, thumbnail: figure.thumbnail }).then(
      (copy) => {
        toasts.add({ title: t('viewer.copyMade'), description: t('viewer.copyMadeText') })
        onOpen(copy.id)
      },
      (error: unknown) => {
        setCopying(false)
        throw error
      },
    )
  }

  const exportNow = () => {
    setExportOpen(false)
    if (!canvas) return
    const settings = { ...chosen, dpi: usableDpi(figure.page, chosen.dpi) }
    if (!exportAll || figure.slides.length === 1) return void canvas.prepareExport().then(() => startExport({ svg: canvas.toSVG({ background: false }), pageMm: figure.page, settings, name: figure.name }))
    void (async () => {
      const hidden = new FigureCanvas(document.createElement('canvas'), page)
      const svgs: string[] = []
      const contexts = letterContexts(figure.slides.map((each) => each.canvas))
      for (const [i, slide] of figure.slides.entries()) {
        await hidden.showSlide(slide.canvas, undefined, contexts.at(i))
        await hidden.prepareExport()
        svgs.push(hidden.toSVG({ background: false }))
      }
      void hidden.dispose()
      startExport({ svg: svgs, pageMm: figure.page, settings, name: figure.name })
    })()
  }

  const owner = figure.access?.owner
  return (
    <div className="flex h-dvh flex-col bg-canvas text-sm text-foreground select-none">
      <header className="flex h-(--topbar-height) shrink-0 items-center gap-2 border-b bg-panel px-2">
        <IconButton icon={ChevronLeft} label={t('viewer.back')} onClick={onBack} />
        <h1 className="min-w-0 truncate px-1 font-medium">{figure.name}</h1>
        <span className="flex shrink-0 items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground" title={owner ? `${t('viewer.viewOnly')}. ${t('viewer.sharedBy', { name: owner.name || owner.email })}` : t('viewer.viewOnly')}>
          <Eye className="size-3.5" aria-hidden="true" /> <span className="max-md:sr-only">{t('viewer.viewOnly')}</span>
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button className="max-md:px-2" onClick={makeCopy} disabled={copying}>
            <Copy className="size-4" aria-hidden="true" /> <span className="max-md:sr-only">{t('viewer.makeCopy')}</span>
          </Button>
          <Button className="max-md:px-2" variant="primary" onClick={() => setExportOpen(true)}>
            <Download className="size-4" aria-hidden="true" /> <span className="max-md:sr-only">{t('viewer.export')}</span>
          </Button>
          {site.AccountControl && (
            <>
              <div className="mx-1 h-5 w-px bg-border" />
              <site.AccountControl />
            </>
          )}
        </div>
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={space} className="absolute inset-0 flex overflow-auto">
          <div ref={frame} className="m-auto p-12">
            <div className="relative shadow-lg">
              <div ref={host} />
              <div className="absolute inset-0" aria-hidden="true" />
            </div>
          </div>
        </div>
        <div className="absolute top-3 right-3">
          <ZoomControls zoom={zoom} onZoomIn={() => zoomStep('in')} onZoomOut={() => zoomStep('out')} onZoomFit={fitPage} />
        </div>
      </div>
      {figure.slides.length > 1 && current && (
        <SlideStrip
          className="shrink-0 justify-center border-t bg-panel"
          slides={figure.slides}
          currentId={current.id}
          aspect={page.width / page.height}
          onSelect={setCurrentId}
          onAdd={() => undefined}
          onDuplicate={() => undefined}
          onDelete={() => undefined}
          onMove={() => undefined}
          readOnly
        />
      )}
      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        pageMm={figure.page}
        settings={chosen}
        onSettingsChange={setSettings}
        slideCount={figure.slides.length}
        allSlides={exportAll}
        onAllSlidesChange={setExportAll}
        onExport={exportNow}
      />
    </div>
  )
}
