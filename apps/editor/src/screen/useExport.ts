import type { ExportSettings } from '@biofigure-lab/export/export-figure'
import { t } from '@biofigure-lab/i18n'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useCallback } from 'react'

import { emitAppEvent } from '../app-events'
import { debugTargets, fakeProgress } from '../debug/debug-targets'
import { loadExportFonts } from '../editor/export-fonts'
import type { PageMm } from '../editor/page-size'

export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'figure'

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Some browsers start the download a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function useExport() {
  const toasts = useToast()

  return useCallback(
    (job: { svg: string | string[]; pageMm: PageMm; settings: ExportSettings; name: string }) => {
      const format = job.settings.format
      const pages = format === 'pdf' ? [job.svg] : [job.svg].flat()
      const fileName = (index: number) => `${safeFileName(job.name)}${pages.length > 1 ? t('defaults.slideSuffix', { number: index + 1 }) : ''}.${format}`
      const title = pages.length > 1 ? t('toast.export.files', { count: pages.length, format: format.toUpperCase() }) : fileName(0)
      const controller = new AbortController()
      const id = toasts.add({
        title: t('toast.export.running', { title }),
        description: t('toast.export.percent', { percent: 0 }),
        timeout: 0,
        data: { progress: 0 },
        actionProps: { children: t('toast.export.cancel'), onClick: () => controller.abort() },
        onClose: () => controller.abort(),
      })
      const showProgress = (progress: number) => toasts.update(id, { description: t('toast.export.percent', { percent: Math.round(progress * 100) }), data: { progress } })
      const run = async () => {
        const delay = import.meta.env.DEV ? debugTargets.exportDelayMs : 0
        const share = delay > 0 ? 0.5 : 0
        if (delay > 0) await fakeProgress(delay, share, controller.signal, showProgress)
        const { exportFigure } = await import('@biofigure-lab/export')
        for (const [index, svg] of pages.entries()) {
          const blob = await exportFigure({
            ...job,
            svg,
            loadFonts: loadExportFonts,
            signal: controller.signal,
            onProgress: (fraction) => showProgress(share + ((index + fraction) / pages.length) * (1 - share)),
          })
          download(blob, fileName(index))
        }
      }
      run().then(
        () => {
          emitAppEvent({ name: 'export', value: format })
          toasts.update(id, { title: t('toast.export.done', { title }), description: t('toast.export.savedToDownloads'), timeout: 5000, data: {}, actionProps: undefined, onClose: undefined })
        },
        (error: unknown) => {
          if (controller.signal.aborted) return toasts.close(id)
          toasts.update(id, {
            title: t('toast.export.failed'),
            description: error instanceof Error ? error.message : t('toast.export.wrong'),
            timeout: 10_000,
            data: {},
            actionProps: undefined,
            onClose: undefined,
          })
        },
      )
    },
    [toasts],
  )
}
