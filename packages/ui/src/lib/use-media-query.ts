import { useSyncExternalStore } from 'react'

const canMatch = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (!canMatch()) return () => undefined
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => canMatch() && window.matchMedia(query).matches,
    () => false,
  )
}

/** Below this width a screen uses its phone layout (Tailwind's `md` breakpoint). */
export const PHONE_QUERY = '(max-width: 767.98px)'

export const usePhoneLayout = () => useMediaQuery(PHONE_QUERY)

/**
 * The editor needs more room than other screens: touch screens narrower than 1024 px or shorter than 500 px
 * (tablets, phones turned sideways) get the phone editor too (BIO-205). The `phone:` CSS variant in
 * styles/index.css is the same rule; keep the two in step.
 */
export const EDITOR_PHONE_QUERY = `${PHONE_QUERY}, (pointer: coarse) and (max-width: 1023.98px), (pointer: coarse) and (max-height: 499.98px)`

export const useEditorPhoneLayout = () => useMediaQuery(EDITOR_PHONE_QUERY)
