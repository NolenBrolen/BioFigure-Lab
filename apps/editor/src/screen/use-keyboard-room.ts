import { useEffect, useState, type RefObject } from 'react'

const MIN_KEYBOARD_HEIGHT_PX = 80

export function useKeyboardRoom(element: RefObject<HTMLElement | null>, enabled: boolean): number {
  const [room, setRoom] = useState(0)
  useEffect(() => {
    const view = window.visualViewport
    if (!enabled || !view) return
    const measure = () => {
      const box = element.current?.getBoundingClientRect()
      const covered = box ? Math.round(box.bottom - (view.offsetTop + view.height)) : 0
      setRoom(covered > MIN_KEYBOARD_HEIGHT_PX ? covered : 0)
    }
    view.addEventListener('resize', measure)
    view.addEventListener('scroll', measure)
    return () => {
      view.removeEventListener('resize', measure)
      view.removeEventListener('scroll', measure)
    }
  }, [element, enabled])
  return enabled ? room : 0
}
