import { formatNumber } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Cloud } from 'lucide-react'

import { Button } from '../button/Button'

export type SyncBannerProps = {
  done: number
  total: number
  onCancel: () => void
}

export function SyncBanner({ done, total, onCancel }: SyncBannerProps) {
  const { t } = useTranslation('ui')
  const label = t('syncBanner.label', { count: total, current: formatNumber(Math.min(done + 1, total)), total: formatNumber(total) })
  return (
    <div className="flex items-center gap-3 border-b bg-primary-subtle px-6 py-2 text-sm text-primary-subtle-foreground">
      <Cloud className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      <div className="min-w-48 space-y-1">
        <div className="text-xs" role="status">
          {label}
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-primary/15" role="progressbar" aria-label={t('syncBanner.progress')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-(--duration-fast)" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
      </div>
      <Button size="sm" variant="ghost" className="ml-auto" onClick={onCancel}>
        {t('syncBanner.cancel')}
      </Button>
    </div>
  )
}
