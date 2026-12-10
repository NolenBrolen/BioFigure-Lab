import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { DropdownMenu, type MenuAction } from '@biofigure-lab/ui/components/menu/Menu'
import { SyncStatus as SyncStatusView } from '@biofigure-lab/ui/components/sync-status/SyncStatus'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { usePhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { ChevronLeft, History, MessageSquare, Moon, MoreHorizontal, Redo2, Share, Share2, Sun, Undo2, UserPlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { site } from '../site/site'
import { defaultName } from '../editor/storage'
import type { FigureSync } from '../site/types'

const KEYS = { undo: 'Mod+Z', redo: 'Mod+Shift+Z' }

type TopBarProps = {
  name: string
  onRename: (name: string) => void
  onBack: () => void
  saveFailed: boolean
  sync?: FigureSync['status']
  onRetrySync?: () => void
  onShare?: () => void
  presence?: ReactNode
  onHistory?: () => void
  historyOpen?: boolean
  you?: ReactNode
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onExport: () => void
  onFeedback?: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  arrange?: ReactNode
  compact?: boolean
}

export function TopBar({ name, onRename, onBack, saveFailed, sync, onRetrySync, onShare, presence, onHistory, historyOpen = false, you, canUndo, canRedo, onUndo, onRedo, onExport, onFeedback, theme, onToggleTheme, arrange, compact = false }: TopBarProps) {
  const { t } = useTranslation()
  const narrow = usePhoneLayout() && compact
  const saveState = saveFailed ? 'blocked' : (sync ?? 'local')
  const saveProblem = saveState === 'blocked' || saveState === 'failed' || saveState === 'waiting'
  const more: MenuAction[] = narrow
    ? [
        ...(onShare ? [{ label: t('topBar.share'), icon: UserPlus, onClick: onShare }] : []),
        ...(onFeedback ? [{ label: t('topBar.feedback'), icon: MessageSquare, onClick: onFeedback }] : []),
      ]
    : []
  const saveStatus = <SyncStatusView state={saveState} compact={compact} onRetry={onRetrySync} />
  return (
    <header className={cn('flex items-center bg-panel', compact ? 'relative gap-3 px-1.5' : 'col-span-3 gap-1 px-2')}>
      <div className={cn('flex items-center', compact ? 'min-w-0 flex-1 gap-1.5' : 'gap-1', !compact && 'min-w-[calc(var(--rail-width)+1px+var(--panel-left-width)-0.5rem)] shrink-0 pr-3')}>
      <IconButton icon={ChevronLeft} label={t('topBar.back')} onClick={onBack} />
      {!compact && <div className="mx-1 h-5 w-px bg-border" />}
      <FigureName name={name} onRename={onRename} compact={compact} />
      {narrow ? <span className={saveProblem ? 'grid h-10 min-w-6 shrink-0 place-items-center' : 'sr-only'}>{saveStatus}</span> : saveStatus}
      </div>
      {arrange}

      <div className={cn('ml-auto flex shrink-0 items-center', compact ? 'gap-3' : 'gap-1')}>
        {onFeedback &&
          !narrow &&
          (compact ? (
            <IconButton icon={MessageSquare} label={t('topBar.feedback')} onClick={onFeedback} />
          ) : (
            <Button variant="ghost" onClick={onFeedback}>
              <MessageSquare className="size-4" strokeWidth={2} aria-hidden="true" />
              {t('topBar.feedback')}
            </Button>
          ))}
        {!compact && (
          <>
            <IconButton icon={theme === 'dark' ? Sun : Moon} label={theme === 'dark' ? t('topBar.theme.toLight') : t('topBar.theme.toDark')} onClick={onToggleTheme} />
            <div className="mx-1 h-5 w-px bg-border" />
          </>
        )}
        {presence}
        {onHistory && !compact && <IconButton icon={History} label={t('topBar.history')} pressed={historyOpen} onClick={onHistory} />}
        <IconButton icon={Undo2} label={t('topBar.undo')} shortcut={KEYS.undo} disabled={!canUndo} onClick={onUndo} />
        <IconButton icon={Redo2} label={t('topBar.redo')} shortcut={KEYS.redo} disabled={!canRedo} onClick={onRedo} />
        {!compact && <div className="mx-1 h-5 w-px bg-border" />}
        {onShare &&
          !narrow &&
          (compact ? (
            <IconButton icon={UserPlus} label={t('topBar.share')} onClick={onShare} />
          ) : (
            <Button onClick={onShare}>
              <Share2 className="size-4" strokeWidth={2} aria-hidden="true" />
              {t('topBar.share')}
            </Button>
          ))}
        {compact ? (
          <IconButton icon={Share} label={t('topBar.export')} onClick={onExport} />
        ) : (
          <Button variant="primary" onClick={onExport}>
            {t('topBar.export')}
          </Button>
        )}
        {more.length > 0 && <DropdownMenu align="end" sections={[{ label: t('topBar.more'), actions: more }]} trigger={<IconButton icon={MoreHorizontal} label={t('topBar.more')} />} />}
        {site.AccountControl && (
          <>
            {!compact && <div className="mx-1 h-5 w-px bg-border" />}
            {you}
            <site.AccountControl />
          </>
        )}
      </div>
    </header>
  )
}

function FigureName({ name, onRename, compact }: { name: string; onRename: (name: string) => void; compact: boolean }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  const className = cn('h-(--control-height) min-w-0 max-w-80 truncate rounded-md font-medium', compact ? 'px-1' : 'px-2')

  if (draft === null) {
    return (
      <button type="button" title={t('topBar.rename')} onClick={() => setDraft(name)} className={`${className} ${compact ? 'phone:h-10' : ''} transition-colors duration-(--duration-instant) hover:bg-accent`}>
        {name}
      </button>
    )
  }
  const finish = () => {
    onRename(draft.trim() || defaultName())
    setDraft(null)
  }
  return (
    <input
      aria-label={t('topBar.figureName')}
      autoFocus
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={(event) => event.target.setSelectionRange(0, event.target.value.length, 'backward')}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish()
        if (event.key === 'Escape') setDraft(null)
      }}
      className={`${className} bg-background ring-1 ring-ring outline-none ${compact ? 'absolute inset-x-2 z-20 max-w-none' : 'w-64'}`}
    />
  )
}
