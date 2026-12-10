import { formatDate } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { KEEP_DAYS } from '@biofigure-lab/figures'
import { ChevronLeft, RotateCcw } from 'lucide-react'
import { useRef } from 'react'

import type { Figure } from '../editor/storage'

const DAY_MS = 24 * 60 * 60 * 1000

export const goneForGoodAt = (deletedAt: number) => deletedAt + KEEP_DAYS * DAY_MS

type RecentlyDeletedProps = {
  figures: Figure[] | undefined
  onRestore: (figure: Figure) => void
  onBack: () => void
}

export function RecentlyDeleted({ figures, onRestore, onBack }: RecentlyDeletedProps) {
  const { t } = useTranslation()
  const back = useRef<HTMLButtonElement>(null)
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 pt-8 pb-24 max-md:px-4">
      <div className="flex flex-col gap-3">
        <div>
          <Button ref={back} variant="ghost" onClick={onBack} className="tap-area -ml-2">
            <ChevronLeft className="size-4" strokeWidth={2} aria-hidden="true" />
            {t('start.deleted.back')}
          </Button>
        </div>
        <div>
          <h1 className="text-lg font-semibold">{t('start.deleted.title')}</h1>
          <p className="text-muted-foreground">{t('start.deleted.description', { days: KEEP_DAYS })}</p>
        </div>
      </div>
      {figures === undefined ? (
        <ul aria-busy="true" aria-label={t('start.deleted.loading')} className={gridClass}>
          {[0, 1, 2, 3].map((key) => (
            <li key={key} className="flex flex-col gap-2">
              <Skeleton className="aspect-[4/3] w-full" />
              <Skeleton shape="text" className="w-2/3" />
              <Skeleton shape="text" className="w-1/2" />
            </li>
          ))}
        </ul>
      ) : figures.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed px-6 py-16 text-center">
          <p className="text-muted-foreground">{t('start.deleted.empty')}</p>
        </div>
      ) : (
        <ul aria-label={t('start.deleted.list')} className={gridClass}>
          {figures.map((figure) => (
            <DeletedRow
              key={figure.id}
              figure={figure}
              onRestore={() => {
                back.current?.focus()
                onRestore(figure)
              }}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-4 gap-y-6'

function DeletedRow({ figure, onRestore }: { figure: Figure; onRestore: () => void }) {
  const { t } = useTranslation()
  const { width, height } = figure.page
  const gone = figure.deletedAt === undefined ? undefined : formatDate(goneForGoodAt(figure.deletedAt), { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <li className="flex flex-col gap-2">
      <span className="grid aspect-[4/3] w-full place-items-center rounded-md border bg-muted p-4">
        <span className="relative max-h-full max-w-full bg-white shadow-sm" style={{ aspectRatio: `${width} / ${height}`, width: width >= height ? '100%' : 'auto', height: width >= height ? 'auto' : '100%' }}>
          {figure.thumbnail && <img src={figure.thumbnail} alt="" className="absolute inset-0 size-full" />}
        </span>
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{figure.name}</span>
        {gone && <span className="text-xs text-muted-foreground">{t('start.deleted.goneOn', { date: gone })}</span>}
      </span>
      {(figure.access?.role ?? 'owner') === 'owner' ? (
        <Button onClick={onRestore} aria-label={t('start.deleted.restoreLabel', { name: figure.name })} className="tap-area w-full">
          <RotateCcw className="size-4" strokeWidth={2} aria-hidden="true" />
          {t('start.deleted.restore')}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">{t('start.deleted.byOwner')}</p>
      )}
    </li>
  )
}
