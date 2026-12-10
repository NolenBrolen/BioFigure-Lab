import { useEffect, useState } from 'react'

const ADMIN_KEY = 'biofigure-lab:admin'
const ADMIN_TIMEOUT_MS = 4000

/** True when the server answers 200, false for 401 or 403 ("no"), undefined when it gave no usable answer (5xx, offline, timeout). */
export async function fetchIsAdmin(fetcher: typeof fetch = fetch): Promise<boolean | undefined> {
  try {
    const response = await fetcher('/api/admin/me', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(ADMIN_TIMEOUT_MS),
    })
    if (response.status === 200) return true
    if (response.status === 401 || response.status === 403) return false
    return undefined
  } catch {
    return undefined
  }
}

/** The saved answer, only when it was saved for this account. */
export function readCachedAdmin(userId: string | null | undefined): boolean {
  if (!userId) return false
  try {
    const value = JSON.parse(localStorage.getItem(ADMIN_KEY) ?? 'null') as { id?: unknown; admin?: unknown } | null
    return value?.id === userId && value.admin === true
  } catch {
    return false
  }
}

function writeCachedAdmin(userId: string | null | undefined, admin: boolean) {
  try {
    if (userId) localStorage.setItem(ADMIN_KEY, JSON.stringify({ id: userId, admin }))
    else localStorage.removeItem(ADMIN_KEY)
  } catch {
  }
}

/** Whether this account is an admin. Nobody signed in: false, nothing asked, the saved answer cleared. */
export function useIsAdmin(userId: string | null | undefined): boolean {
  const [state, setState] = useState(() => ({ id: userId, admin: readCachedAdmin(userId) }))
  useEffect(() => {
    if (!userId) {
      writeCachedAdmin(null, false)
      return
    }
    let current = true
    void fetchIsAdmin().then((admin) => {
      if (!current || admin === undefined) return
      writeCachedAdmin(userId, admin)
      setState({ id: userId, admin })
    })
    return () => {
      current = false
    }
  }, [userId])
  return state.id === userId ? state.admin : readCachedAdmin(userId)
}
