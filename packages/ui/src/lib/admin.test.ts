// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchIsAdmin, useIsAdmin } from './admin'

const answer = (status: number) => vi.fn(() => Promise.resolve(new Response('{}', { status }))) as unknown as typeof fetch

describe('fetchIsAdmin', () => {
  it('is true on 200 and false on 401 and 403', async () => {
    expect(await fetchIsAdmin(answer(200))).toBe(true)
    expect(await fetchIsAdmin(answer(401))).toBe(false)
    expect(await fetchIsAdmin(answer(403))).toBe(false)
  })

  it('gives no answer (undefined) for a server error or a failed request', async () => {
    expect(await fetchIsAdmin(answer(500))).toBeUndefined()
    expect(await fetchIsAdmin(() => Promise.reject(new TypeError('offline')))).toBeUndefined()
  })
})

describe('useIsAdmin', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('keeps the saved answer when the server gives none', async () => {
    localStorage.setItem('biofigure-lab:admin', JSON.stringify({ id: 'ana', admin: true }))
    const fetcher = answer(500)
    vi.stubGlobal('fetch', fetcher)
    const { result } = renderHook(() => useIsAdmin('ana'))
    await waitFor(() => expect(fetcher).toHaveBeenCalled())
    await Promise.resolve()
    expect(result.current).toBe(true)
    expect(localStorage.getItem('biofigure-lab:admin')).toContain('"admin":true')
  })
})
