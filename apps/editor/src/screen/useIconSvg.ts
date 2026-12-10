import { useEffect, useState, type RefObject } from 'react'

import { cachedIconSvg, loadIconSvg } from '../editor/icon-library'

const waiting = new Map<Element, () => void>()
let observer: IntersectionObserver | undefined

function whenNear(element: Element, then: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    then()
    return () => undefined
  }
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const callback = entry.isIntersecting ? waiting.get(entry.target) : undefined
        if (!callback) continue
        waiting.delete(entry.target)
        observer?.unobserve(entry.target)
        callback()
      }
    },
    { rootMargin: '400px' },
  )
  waiting.set(element, then)
  observer.observe(element)
  return () => {
    waiting.delete(element)
    observer?.unobserve(element)
  }
}

export function useIconSvg(iconId: string | undefined, near?: RefObject<Element | null>): string | undefined {
  const [loaded, setLoaded] = useState<{ id: string; svg: string }>()
  const cached = iconId ? cachedIconSvg(iconId) : undefined

  useEffect(() => {
    if (!iconId || cachedIconSvg(iconId) !== undefined) return
    let live = true
    const load = () => {
      loadIconSvg(iconId).then(
        (svg) => {
          if (live && svg) setLoaded({ id: iconId, svg })
        },
        () => undefined,
      )
    }
    const element = near?.current
    const stop = element ? whenNear(element, load) : (load(), undefined)
    return () => {
      live = false
      stop?.()
    }
  }, [iconId, near])

  return cached ?? (loaded && loaded.id === iconId ? loaded.svg : undefined)
}
