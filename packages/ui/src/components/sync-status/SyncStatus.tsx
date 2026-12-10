import { useTranslation } from '@biofigure-lab/i18n/react'
import { Check, CircleAlert, Laptop, LoaderCircle, type LucideIcon } from 'lucide-react'

import { cn } from '../../lib/cn'
import { Tooltip } from '../tooltip/Tooltip'

export type SyncState = 'local' | 'synced' | 'syncing' | 'waiting' | 'failed' | 'blocked'

const LOOK: Record<SyncState, { icon: LucideIcon; tone?: string; spin?: boolean }> = {
  local: { icon: Check },
  synced: { icon: Check },
  syncing: { icon: LoaderCircle, spin: true },
  waiting: { icon: Laptop },
  failed: { icon: CircleAlert, tone: 'text-destructive-text' },
  blocked: { icon: CircleAlert, tone: 'text-destructive-text' },
}

export type SyncStatusProps = {
  state: SyncState
  /** Phones: the icon only (the words stay for screen readers). */
  compact?: boolean
  /** Try again, offered in the `failed` state. */
  onRetry?: () => void
}

export function SyncStatus({ state, compact = false, onRetry }: SyncStatusProps) {
  const { t } = useTranslation('ui')
  const { icon: Icon, tone, spin } = LOOK[state]
  const text = t(`syncStatus.text.${state}`)
  const detail = t(`syncStatus.detail.${state}`)
  const retry = state === 'failed' && onRetry
  return (
    <Tooltip label={detail} multiline>
      <button
        type="button"
        onClick={retry ? onRetry : undefined}
        aria-disabled={retry ? undefined : true}
        className={cn(
          'flex shrink-0 items-center gap-1 rounded-sm px-1 text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
          retry ? 'cursor-pointer hover:underline' : 'cursor-default',
          tone,
        )}
      >
        <Icon className={cn('size-3.5', spin && 'animate-spin motion-reduce:animate-none')} strokeWidth={2} aria-hidden="true" />
        <span role="status" className={cn(compact && 'sr-only')}>
          {text}
        </span>
      </button>
    </Tooltip>
  )
}
