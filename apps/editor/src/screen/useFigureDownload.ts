import type { ExportFormat } from '@biofigure-lab/export/export-figure'
import { usableDpi } from '@biofigure-lab/export/sizing'
import { t } from '@biofigure-lab/i18n'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useCallback } from 'react'

import type { Figure } from '../editor/storage'
import { loadExportSettings } from './export-settings'
import { useExport } from './useExport'

export function useFigureDownload() {
  const startExport = useExport()
  const toasts = useToast()
  return useCallback(
    (figure: Figure, format: ExportFormat) => {
      void (async () => {
        const [{ FigureCanvas }, { letterContexts }, { mmToPx }] = await Promise.all([import('../editor/FigureCanvas'), import('../editor/panel-letters'), import('../editor/units')])
        const page = { width: mmToPx(figure.page.width), height: mmToPx(figure.page.height) }
        const hidden = new FigureCanvas(document.createElement('canvas'), page)
        try {
          const contexts = letterContexts(figure.slides.map((each) => each.canvas))
          const svgs: string[] = []
          for (const [i, slide] of figure.slides.entries()) {
            await hidden.showSlide(slide.canvas, undefined, contexts.at(i))
            await hidden.prepareExport()
            svgs.push(hidden.toSVG({ background: false }))
          }
          const last = loadExportSettings()
          const settings = { ...last, format, dpi: usableDpi(figure.page, last.dpi) }
          startExport({ svg: svgs.length === 1 ? (svgs[0] ?? '') : svgs, pageMm: figure.page, settings, name: figure.name })
        } finally {
          void hidden.dispose()
        }
      })().catch(() => toasts.add({ title: t('toast.export.failed'), description: t('toast.export.wrong') }))
    },
    [startExport, toasts],
  )
}
