import type { ExportFormat, ExportSettings } from '@biofigure-lab/export/export-figure'
import { t, formatNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { PNG_DPIS, pngFits, pngSize, usableDpi, type PngDpi } from '@biofigure-lab/export/sizing'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Dialog, DialogClose } from '@biofigure-lab/ui/components/dialog/Dialog'
import { Select } from '@biofigure-lab/ui/components/select/Select'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'

import type { PageMm } from '../editor/page-size'

const formatOptions = (): { value: ExportFormat; label: string; detail: string }[] => [
  { value: 'png', label: t('export.format.png.label'), detail: t('export.format.png.detail') },
  { value: 'svg', label: t('export.format.svg.label'), detail: t('export.format.svg.detail') },
  { value: 'pdf', label: t('export.format.pdf.label'), detail: t('export.format.pdf.detail') },
]

const pixels = (value: number) => formatNumber(value, { useGrouping: false })

type ExportDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  pageMm: PageMm
  settings: ExportSettings
  onSettingsChange: (settings: ExportSettings) => void
  onExport: () => void
  slideCount: number
  allSlides: boolean
  onAllSlidesChange: (all: boolean) => void
}

export function ExportDialog({ open, onOpenChange, pageMm, settings, onSettingsChange, onExport, slideCount, allSlides, onAllSlidesChange }: ExportDialogProps) {
  const { t } = useTranslation()
  const change = (patch: Partial<ExportSettings>) => onSettingsChange({ ...settings, ...patch })
  const dpiOptions = PNG_DPIS.map((dpi) => {
    const size = pngSize(pageMm, dpi)
    const fits = pngFits(pageMm, dpi)
    const detail = t('export.sizePx', { width: pixels(size.width), height: pixels(size.height) })
    return { value: String(dpi), label: t('export.dpi', { dpi }), detail: fits ? detail : t('export.tooLarge', { size: detail }), disabled: !fits }
  })

  return (
    <Dialog
      title={t('export.title')}
      description={t('export.description', { width: pageMm.width, height: pageMm.height })}
      placement="side"
      open={open}
      onOpenChange={onOpenChange}
      actions={
        <>
          <DialogClose render={<Button>{t('export.cancel')}</Button>} />
          <Button variant="primary" onClick={onExport}>
            {t('export.title')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {slideCount > 1 && (
          <Select
            label={t('export.slides.label')}
            labelPosition="above"
            options={[
              { value: 'current', label: t('export.slides.current') },
              {
                value: 'all',
                label: t('export.slides.all', { count: slideCount }),
                detail: settings.format === 'pdf' ? t('export.slides.pdfPages') : t('export.slides.files'),
              },
            ]}
            value={allSlides ? 'all' : 'current'}
            onValueChange={(value) => onAllSlidesChange(value === 'all')}
          />
        )}
        <Select label={t('export.fileType')} labelPosition="above" options={formatOptions()} value={settings.format} onValueChange={(format) => change({ format })} />
        <div className={settings.format === 'png' ? undefined : 'invisible'} aria-hidden={settings.format !== 'png'}>
          <Select
            label={t('export.resolution')}
            labelPosition="above"
            options={dpiOptions}
            value={String(usableDpi(pageMm, settings.dpi))}
            onValueChange={(dpi) => change({ dpi: Number(dpi) as PngDpi })}
            disabled={settings.format !== 'png'}
          />
        </div>
        <Toggle
          label={t('export.transparent.label')}
          description={t('export.transparent.description')}
          checked={settings.transparent}
          onCheckedChange={(transparent) => change({ transparent })}
        />
      </div>
    </Dialog>
  )
}
