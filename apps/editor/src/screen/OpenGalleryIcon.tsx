import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { useEffect, useRef, useState } from 'react'

import { emitAppEvent } from '../app-events'
import { prepareGalleryIcon } from '../editor/gallery-icon'
import { iconFileName } from '../editor/icon-library'
import { keepBrowserDataOnce } from '../editor/keep-data'
import { DEFAULT_PAGE } from '../editor/page-size'
import { defaultName, type FigureStore } from '../editor/storage'

type Props = {
  id: string
  store: FigureStore
  ready: Promise<unknown>
  onOpen: (id: string) => void
  onExit: () => void
}

export function OpenGalleryIcon({ id, store, ready, onOpen, onExit }: Props) {
  const { t } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'preparing' | 'saving' | 'missing' | 'failed'>('preparing')
  const pending = useRef<AbortController>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    pending.current = controller
    const open = async () => {
      try {
        await ready
        signal.throwIfAborted()
        const slide = await prepareGalleryIcon(id, signal)
        signal.throwIfAborted()
        if (!slide) {
          setStatus('missing')
          return
        }
        pending.current = null
        setStatus('saving')
        const figure = await store.create(DEFAULT_PAGE, defaultName(), slide)
        if (!signal.aborted) {
          void keepBrowserDataOnce()
          emitAppEvent({ name: 'icon_used', value: iconFileName(id) })
          onOpen(figure.id)
        }
      } catch {
        if (!signal.aborted) setStatus('failed')
      }
    }
    void open()
    return () => controller.abort()
  }, [attempt, id, onOpen, ready, store])

  const busy = status === 'preparing' || status === 'saving'
  const exit = () => {
    if (status === 'preparing' && !pending.current) return
    pending.current?.abort()
    onExit()
  }
  const retry = () => {
    setStatus('preparing')
    setAttempt((current) => current + 1)
  }
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        {busy && <Skeleton className="h-16 w-16" />}
        <h1 className="text-lg font-semibold" role={busy ? 'status' : 'alert'}>
          {busy ? t('openIcon.opening') : status === 'missing' ? t('openIcon.missing') : t('openIcon.failed')}
        </h1>
        {status !== 'saving' && (
          <div className="flex gap-2">
            <Button onClick={exit}>{busy ? t('openIcon.cancel') : t('openIcon.yourFigures')}</Button>
            {status === 'failed' && <Button variant="primary" onClick={retry}>{t('openIcon.tryAgain')}</Button>}
          </div>
        )}
      </div>
    </main>
  )
}
