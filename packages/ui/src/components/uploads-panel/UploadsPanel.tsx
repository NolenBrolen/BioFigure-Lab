import { useTranslation } from '@biofigure-lab/i18n/react'
import { ImageUp, Loader2, X } from 'lucide-react'
import { useState, type DragEvent } from 'react'

import { cn } from '../../lib/cn'
import { Button } from '../button/Button'
import { Callout } from '../callout/Callout'
import { Panel } from '../panel/Panel'
import { Skeleton } from '../skeleton/Skeleton'

export type UploadsPanelItem = {
  id: string
  name: string
  /** The thumbnail's address; without one a placeholder shows until it arrives. */
  src?: string
}

export type UploadsPanelProps = {
  items: readonly UploadsPanelItem[]
  /** The list is still being read: placeholders show instead of thumbnails. */
  loading?: boolean
  /** A file being checked and stored now. Its progress line has Cancel. */
  uploading?: { name: string; detail?: string; progress?: number }
  /** A note above the grid, e.g. that the browser's space is running low. */
  warning?: string
  /** What the bottom line says, e.g. "Uploads use 142 MB of about 1 GB". */
  spaceText: string
  /** How much of the browser's space is used, 0 to 1 (the bar under the text). */
  spaceUsed: number
  /** Over 80% used: the bar turns to the warning color. */
  spaceLow?: boolean
  /** What can be uploaded, shown in the drop zone. */
  limitText?: string
  /** The drag type a thumbnail carries its id under, for dropping it on the page. */
  dragType: string
  /** Opens the file picker. */
  onUpload: () => void
  /** Files let go on the drop zone. */
  onFiles: (files: File[]) => void
  /** Add this picture to the page. */
  onPlace: (id: string) => void
  onRemove: (id: string) => void
  /** Stop adding the file and drop its work. */
  onCancelUpload: () => void
}

const PLACEHOLDERS = 6

export function UploadsPanel({ items, loading = false, uploading, warning, spaceText, spaceUsed, spaceLow = false, limitText, dragType, onUpload, onFiles, onPlace, onRemove, onCancelUpload }: UploadsPanelProps) {
  const { t } = useTranslation('ui')
  const [over, setOver] = useState(false)
  const empty = !loading && items.length === 0 && !uploading
  const dropFiles = (event: DragEvent) => {
    const files = [...event.dataTransfer.files]
    setOver(false)
    if (files.length === 0) return
    event.preventDefault()
    onFiles(files)
  }
  return (
    <Panel title={t('uploadsPanel.title')} className="min-h-0 flex-1">
      <div className="flex min-h-full flex-col">
        <div className="flex flex-1 flex-col gap-3 p-3">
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
            onDrop={dropFiles}
            className={cn(
              'flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 text-center transition-colors duration-(--duration-instant)',
              empty ? 'py-8' : 'py-4',
              over ? 'border-primary bg-primary-subtle' : 'border-border-strong bg-muted/40',
            )}
          >
            <span className="grid size-9 place-items-center rounded-full bg-primary-subtle text-primary-subtle-foreground">
              <ImageUp className="size-4.5" aria-hidden="true" />
            </span>
            <p className="font-medium">{t('uploadsPanel.dragHere')}</p>
            <Button variant="primary" onClick={onUpload}>
              <ImageUp aria-hidden="true" /> {t('uploadsPanel.uploadPicture')}
            </Button>
            <p className="text-xs text-muted-foreground">{limitText ?? t('uploadsPanel.limits')}</p>
          </div>

          {uploading && (
            <div role="status" className="flex items-center gap-2 rounded-md border bg-panel p-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-muted">
                <Loader2 className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{uploading.name}</p>
                <p className="text-xs text-muted-foreground">{uploading.detail ?? t('uploadsPanel.adding')}</p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-(--duration-base)" style={{ width: `${Math.round((uploading.progress ?? 0.1) * 100)}%` }} />
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={onCancelUpload}>
                {t('uploadsPanel.cancel')}
              </Button>
            </div>
          )}

          {warning && <Callout>{warning}</Callout>}

          {(loading || items.length > 0) && (
            <>
              <h3 className="section-label">
                {t('uploadsPanel.myUploads')} {!loading && <span className="font-normal text-muted-foreground">· {items.length}</span>}
              </h3>
              <ul aria-label={t('uploadsPanel.myUploads')} aria-busy={loading || undefined} className="grid grid-cols-3 gap-2">
                {loading
                  ? Array.from({ length: PLACEHOLDERS }, (_, i) => (
                      <li key={i} className="aspect-square">
                        <Skeleton className="size-full" />
                      </li>
                    ))
                  : items.map((item) => (
                      <li
                        key={item.id}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData(dragType, item.id)
                          event.dataTransfer.effectAllowed = 'copy'
                        }}
                        className="group relative aspect-square overflow-hidden rounded-md bg-muted ring-1 ring-border ring-inset hover:ring-border-strong has-focus-visible:ring-2 has-focus-visible:ring-ring"
                      >
                        <button type="button" aria-label={t('uploadsPanel.addToPage', { name: item.name })} onClick={() => onPlace(item.id)} className="grid size-full place-items-center p-1.5 outline-none">
                          {item.src ? <img src={item.src} alt="" draggable={false} className="max-h-full max-w-full object-contain" /> : <Skeleton className="size-full" />}
                        </button>
                        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-black/65 px-1.5 py-1 text-[10px] text-white opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">{item.name}</span>
                        <button
                          type="button"
                          title={t('uploadsPanel.remove')}
                          aria-label={t('uploadsPanel.removeNamed', { name: item.name })}
                          onClick={() => onRemove(item.id)}
                          className="absolute top-1 right-1 grid size-5 place-items-center rounded bg-panel/95 text-foreground opacity-0 shadow-sm group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <X className="size-3" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
              </ul>
            </>
          )}
        </div>
        <div className="sticky bottom-0 border-t bg-panel p-3">
          <div className="flex flex-col gap-1.5">
            <div role="progressbar" aria-label={t('uploadsPanel.spaceUsed')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(spaceUsed * 100)} className="h-1 overflow-hidden rounded-full bg-muted">
              <div className={cn('h-full rounded-full', spaceLow ? 'bg-warning' : 'bg-primary')} style={{ width: `${Math.min(100, Math.max(0, spaceUsed * 100))}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">{spaceText}</p>
          </div>
        </div>
      </div>
    </Panel>
  )
}
