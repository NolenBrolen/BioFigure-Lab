import { createContext, useContext, useEffect, useState, type RefObject } from 'react'

export const SheetTitleEnd = createContext<HTMLElement | null>(null)

/**
 * The title row's spot. With `own` (an element of the control), only while
 * that element is shown: the sheet keeps the rows of its other settings
 * mounted but hidden, and their actions mustn't land in this title.
 */
export function useSheetTitleEnd(own?: RefObject<HTMLElement | null>): HTMLElement | null {
  const spot = useContext(SheetTitleEnd)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const element = own?.current
    if (!element || !spot) return
    const check = () => setShown(!element.closest('[hidden]'))
    check()
    const observer = new MutationObserver(check)
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] })
    return () => observer.disconnect()
  }, [own, spot])
  return own ? (shown ? spot : null) : spot
}
