import { useTranslation } from '@biofigure-lab/i18n/react'
import { formatNumber, t as translate } from '@biofigure-lab/i18n'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { BookOpen, FileText, Maximize, Ruler, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import type { UiT } from '../../lib/ui-t'
import { usePhoneLayout } from '../../lib/use-media-query'
import { IconButton } from '../icon-button/IconButton'
import { SegmentedToggle } from '../segmented-toggle/SegmentedToggle'
import { figureColumns, fittedFigureMm, PAGE_PX, PaperPreview, TEXT_WIDTH_MM, type PaperLayout } from './PaperPreview'

export type PaperZoom = 'fit' | 'actual'

export type PaperPreviewWindowProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The figure, e.g. its SVG. An `<svg>` child is stretched to its size on paper. */
  figure: ReactNode
  figureMm: { width: number; height: number }
  caption?: string
}

const layouts = (t: UiT) =>
  [
    { value: 'title-page', icon: BookOpen, label: t('paperPreview.titlePage') },
    { value: 'inside-page', icon: FileText, label: t('paperPreview.insidePage') },
  ] as const

const zooms = (t: UiT) =>
  [
    { value: 'fit', icon: Maximize, label: t('paperPreview.fitPage') },
    { value: 'actual', icon: Ruler, label: t('paperPreview.actualSize') },
  ] as const

const MARGIN = 32
const PHONE_WIDTH = 768
const PHONE_MARGIN = 10

/** What journals call a figure this wide. */
export function columnName(widthMm: number): string {
  if (widthMm > TEXT_WIDTH_MM + 6) return translate('paperPreview.wider', { ns: 'ui' })
  return translate(`pageSize.presets.${figureColumns(widthMm)}`, { ns: 'ui' })
}

export function PaperPreviewWindow({ open, onOpenChange, figure, figureMm, caption }: PaperPreviewWindowProps) {
  const { t } = useTranslation('ui')
  const [layout, setLayout] = useState<PaperLayout>('title-page')
  const [zoom, setZoom] = useState<PaperZoom>('fit')
  const shrunk = fittedFigureMm(figureMm, layout).shrunk
  const phone = usePhoneLayout()

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup className="fixed inset-0 z-50 flex flex-col bg-canvas text-sm text-foreground outline-none transition-opacity duration-(--duration-base) data-ending-style:opacity-0 data-starting-style:opacity-0">
          <div className="flex shrink-0 items-center gap-3 border-b bg-panel px-3 max-md:flex-wrap max-md:gap-x-3 max-md:gap-y-0 max-md:py-1.5 md:h-(--topbar-height,3rem)">
            <DialogPrimitive.Title className="font-medium">{t('paperPreview.title')}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-muted-foreground max-md:order-last max-md:w-full max-md:text-xs md:truncate">
              {t('paperPreview.description', { column: columnName(figureMm.width), width: formatNumber(figureMm.width), height: formatNumber(figureMm.height) })}
              {shrunk && t('paperPreview.shrunk')}
            </DialogPrimitive.Description>
            <div className="ml-auto flex items-center gap-2">
              {!phone && (
                <>
                  <SegmentedToggle label={t('paperPreview.pageLayout')} showLabels options={layouts(t)} value={layout} onValueChange={setLayout} />
                  <SegmentedToggle label={t('paperPreview.zoom')} showLabels options={zooms(t)} value={zoom} onValueChange={setZoom} />
                  <div className="mx-1 h-5 w-px bg-border" />
                </>
              )}
              <DialogPrimitive.Close render={<IconButton icon={X} label={t('paperPreview.closePreview')} />} />
            </div>
          </div>
          <PageArea zoom={zoom}>{(scale) => <PaperPreview figure={figure} figureMm={figureMm} caption={caption} layout={layout} scale={scale} className="shadow-(--elevation-page)" />}</PageArea>
          {phone && (
            <div className="flex shrink-0 gap-2 border-t bg-panel p-2">
              <SegmentedToggle stacked label={t('paperPreview.pageLayout')} options={layouts(t)} value={layout} onValueChange={setLayout} className="flex-1" />
              <SegmentedToggle stacked label={t('paperPreview.zoom')} options={zooms(t)} value={zoom} onValueChange={setZoom} className="flex-1" />
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function PageArea({ zoom, children }: { zoom: PaperZoom; children: (scale: number) => ReactNode }) {
  const area = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(0)

  useLayoutEffect(() => {
    const element = area.current
    if (!element) return
    const update = () => {
      const margin = element.clientWidth < PHONE_WIDTH ? PHONE_MARGIN : MARGIN
      const width = element.clientWidth - 2 * margin
      const height = element.clientHeight - 2 * margin
      setFit(Math.max(0.1, Math.min(width / PAGE_PX.width, height / PAGE_PX.height)))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const scale = zoom === 'actual' ? 1 : fit
  return (
    <div ref={area} className="min-h-0 flex-1 overflow-auto p-8 max-md:p-2.5 md:[scrollbar-gutter:stable]">
      <div className="mx-auto w-fit">{scale > 0 && children(scale)}</div>
    </div>
  )
}
