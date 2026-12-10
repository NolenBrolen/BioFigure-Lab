import { t } from '@biofigure-lab/i18n'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { formatShortcut } from '@biofigure-lab/ui/lib/shortcut'
import { useEffect, useRef } from 'react'

import type { FigureCanvas, LockedNotice } from '../editor/FigureCanvas'

export function lockedMessage(notice: LockedNotice, phone: boolean): { title: string; description: string } {
  const shortcut = formatShortcut('Mod+Shift+L')
  if (notice === 'grouped') return { title: t('toast.locked.groupTitle'), description: phone ? t('toast.locked.tap') : t('toast.locked.groupText', { shortcut }) }
  if (notice === 'kept') return { title: t('toast.locked.keptTitle'), description: phone ? t('toast.locked.keptPhone') : t('toast.locked.keptText', { shortcut }) }
  return { title: t('toast.locked.title'), description: phone ? t('toast.locked.tap') : t('toast.locked.press', { shortcut }) }
}

export function useLockedToast(figure: FigureCanvas | null, toasts: ReturnType<typeof useToast>, phone: boolean): void {
  const latest = useRef({ toasts, phone })
  useEffect(() => {
    latest.current = { toasts, phone }
  })
  useEffect(
    () =>
      figure?.onLockedAttempt((notice) => {
        const now = latest.current
        now.toasts.add({ id: 'locked', ...lockedMessage(notice, now.phone), data: { wrap: true } })
      }),
    [figure],
  )
}
