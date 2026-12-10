import { useTranslation } from '@biofigure-lab/i18n/react'
import { Check, Copy, FileUp, Lightbulb, Loader2 } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'

import { cn } from '../../lib/cn'
import { Button } from '../button/Button'
import { Dialog, type DialogPlacement } from '../dialog/Dialog'

/** The line that makes matplotlib keep its text as text in an SVG. */
export const FONT_TYPE_LINE = "plt.rcParams['svg.fonttype'] = 'none'"

export type MatplotlibImportDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The file that was chosen or dropped. */
  onFile: (file: File) => void
  /** A file is being read: the drop box shows a progress line. */
  busy?: boolean
  /** Centered card (default) or, on phones, a sheet. */
  placement?: DialogPlacement
}

export function MatplotlibImportDialog({ open, onOpenChange, onFile, busy = false, placement = 'center' }: MatplotlibImportDialogProps) {
  const { t } = useTranslation('ui')
  const input = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const [over, setOver] = useState(false)
  const copy = () => {
    void navigator.clipboard?.writeText(FONT_TYPE_LINE).then(() => setCopied(true))
  }
  const drop = (event: DragEvent) => {
    setOver(false)
    const file = event.dataTransfer.files[0]
    if (!file) return
    event.preventDefault()
    onFile(file)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('matplotlibImport.title')} placement={placement}>
      <div className="space-y-6">
        <section aria-label={t('matplotlibImport.tip')} className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary-subtle/60 px-3 py-3">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 space-y-2">
            <p>{t('matplotlibImport.stepSave')}</p>
            <div className="flex items-center gap-1 rounded-md border bg-panel py-1 pr-1 pl-2.5">
              <code aria-label={t('matplotlibImport.snippetLabel')} className="min-w-0 flex-1 font-mono text-xs break-all">
                {FONT_TYPE_LINE}
              </code>
              <Button variant="ghost" size="sm" onClick={copy}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                <span aria-live="polite">{copied ? t('matplotlibImport.copied') : t('matplotlibImport.copy')}</span>
              </Button>
            </div>
          </div>
        </section>
        <div className="space-y-2.5">
          <p>{t('matplotlibImport.stepChoose')}</p>
          <div
            data-over={over || undefined}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'copy'
              setOver(true)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
            }}
            onDrop={drop}
            className={cn(
              'flex min-h-44 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-3 py-5 text-center transition-colors duration-(--duration-instant)',
              over ? 'border-primary bg-primary-subtle' : 'border-border-strong bg-muted/40',
            )}
          >
            {busy ? (
              <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> {t('matplotlibImport.importing')}
              </p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">{t('matplotlibImport.dropHere')}</p>
                <Button variant="primary" data-autofocus="" onClick={() => input.current?.click()}>
                  <FileUp aria-hidden="true" /> {t('matplotlibImport.chooseFile')}
                </Button>
              </>
            )}
            <input
              ref={input}
              type="file"
              accept=".svg,image/svg+xml"
              hidden
              data-testid="matplotlib-file"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) onFile(file)
              }}
            />
          </div>
        </div>
      </div>
    </Dialog>
  )
}
