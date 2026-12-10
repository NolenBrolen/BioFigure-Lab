import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { debugTargets } from './debug/debug-targets'

import { EditorScreen } from './screen/EditorScreen'
import { OpenFigure } from './screen/OpenFigure'
import { OpenGalleryIcon } from './screen/OpenGalleryIcon'
import { StartScreen } from './screen/StartScreen'
import { usePictureSource } from './screen/use-pictures'
import { ViewerScreen } from './screen/ViewerScreen'
import { site } from './site/site'
import { staysAfterAccountChange } from './account-change'

const DebugPanel = import.meta.env.DEV ? lazy(() => import('./debug/DebugPanel')) : null
if (import.meta.env.DEV) void import('./debug/figure-builder').then((builder) => builder.installFigureBuilder())

const FIGURE_ROUTE = /^#\/figure\/(.+)$/
const ARENA_ROUTE = '#/arena'
const DELETED_ROUTE = '#/deleted'
const FIGURE_SCREENS = { Editor: EditorScreen, Viewer: ViewerScreen }

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}
const openFigureId = () => FIGURE_ROUTE.exec(window.location.hash)?.[1]
const onArena = () => window.location.hash === ARENA_ROUTE
const onDeleted = () => window.location.hash === DELETED_ROUTE

const openFigure = (id: string) => {
  window.location.hash = `#/figure/${id}`
}
const showArena = () => {
  window.location.hash = ARENA_ROUTE
}
const showDeleted = () => {
  window.location.hash = DELETED_ROUTE
}
const showStart = () => {
  history.pushState(null, '', window.location.pathname + window.location.search)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function consumeGalleryLink(figureId?: string) {
  const url = new URL(window.location.href)
  url.searchParams.delete('icon')
  url.hash = figureId ? `/figure/${figureId}` : ''
  history.replaceState(history.state, '', url)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function App() {
  const figureId = useSyncExternalStore(subscribe, openFigureId)
  const arena = useSyncExternalStore(subscribe, onArena) && site.arena !== null
  const deleted = useSyncExternalStore(subscribe, onDeleted)
  const { store, ready, key, signedIn } = site.useFigures()
  usePictureSource(store)
  const siteScreen = site.useScreen(showStart, FIGURE_SCREENS)
  const [galleryIcon, setGalleryIcon] = useState(() => (figureId ? null : new URLSearchParams(window.location.search).get('icon')))
  const finishGalleryLink = useCallback((id?: string) => {
    consumeGalleryLink(id)
    setGalleryIcon(null)
  }, [])

  const lastKey = useRef(key)
  useEffect(() => {
    if (lastKey.current === key) return
    lastKey.current = key
    if (staysAfterAccountChange(window.location.hash)) return
    showStart()
  }, [key])

  useEffect(() => {
    if (import.meta.env.DEV) debugTargets.store = store
  }, [store])

  return (
    <ToastProvider>
      <site.Provider store={store}>
        {siteScreen ??
          (figureId ? (
            <OpenFigure key={`${key}:${figureId}`} id={figureId} store={store} ready={ready} screens={FIGURE_SCREENS} onBack={showStart} onOpen={openFigure} />
          ) : galleryIcon !== null ? (
            <OpenGalleryIcon id={galleryIcon} store={store} ready={ready} onOpen={finishGalleryLink} onExit={finishGalleryLink} />
          ) : (
            <StartScreen key={key} store={store} ready={ready} signedIn={signedIn} onOpen={openFigure} page={arena ? 'arena' : deleted ? 'deleted' : 'figures'} onPage={(page) => (page === 'arena' ? showArena() : page === 'deleted' ? showDeleted() : showStart())} />
          ))}
      </site.Provider>
      <ToastViewport />
      {DebugPanel && (
        <Suspense>
          <DebugPanel />
        </Suspense>
      )}
    </ToastProvider>
  )
}
