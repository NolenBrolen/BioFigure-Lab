import { useTranslation } from '@biofigure-lab/i18n/react'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { FileQuestion } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { Figure, FigureStore } from '../editor/storage'
import type { FigureScreens } from '../site/types'

const leaveMissingFigure = () => {
  history.replaceState(history.state, '', window.location.pathname + window.location.search)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export type OpenFigureProps = {
  id: string
  store: FigureStore
  ready: Promise<unknown>
  screens: FigureScreens
  onBack: () => void
  onOpen: (id: string) => void
}

export function OpenFigure({ id, store, ready, screens, onBack, onOpen }: OpenFigureProps) {
  const { Editor, Viewer } = screens
  const [figure, setFigure] = useState<Figure>()
  const [opened, setOpened] = useState(0)
  const { add: addToast } = useToast()
  const { t } = useTranslation()

  useEffect(() => {
    let current = true
    void ready
      .then(() => store.get(id))
      .then((found) => {
        if (!current) return
        if (found) return setFigure(found)
        addToast({
          id: 'figure-not-found',
          title: t('openFigure.notFoundTitle'),
          description: t('openFigure.notFoundText'),
          timeout: 10_000,
          data: { wrap: true, lead: <FileQuestion className="size-5 text-primary" aria-hidden="true" /> },
        })
        leaveMissingFigure()
      })
    return () => {
      current = false
    }
  }, [id, store, ready, opened, addToast, t])

  useEffect(
    () =>
      store.subscribe((change) => {
        if (change.source === 'local' || change.id !== id) return
        void store.get(id).then((fresh) => {
          if (!fresh) return onBack()
          const role = (current?: Figure) => current?.access?.role ?? 'owner'
          setFigure((shown) => {
            if (!shown) return shown
            if (role(fresh) !== role(shown)) {
              setOpened((n) => n + 1)
              return fresh
            }
            return role(shown) === 'view' ? fresh : shown
          })
        })
      }),
    [id, store, onBack],
  )

  if (!figure) return <div className="h-dvh bg-background" aria-busy="true" />
  if (figure.access?.role === 'view') return <Viewer figure={figure} store={store} onBack={onBack} onOpen={onOpen} />
  return <Editor key={opened} figure={figure} store={store} onBack={onBack} onReload={() => setOpened((n) => n + 1)} />
}
