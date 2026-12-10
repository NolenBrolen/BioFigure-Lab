// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { FigureCanvas, LockedNotice } from '../editor/FigureCanvas'
import { lockedMessage, useLockedToast } from './locked-toast'

describe('locked toast', () => {
  it('names the unlock key on desktop and a tap on phones, which have no keys', () => {
    expect(lockedMessage('locked', false).description).not.toBe(lockedMessage('locked', true).description)
    expect(lockedMessage('locked', true).description).toBe(lockedMessage('grouped', true).description)
  })

  it('is one toast: every attempt uses the same id so it refreshes instead of piling up', () => {
    let attempt: ((notice: LockedNotice) => void) | undefined
    const figure = { onLockedAttempt: (listener: (notice: LockedNotice) => void) => ((attempt = listener), () => undefined) } as unknown as FigureCanvas
    const add = vi.fn<(toast: { id: string }) => void>()
    renderHook(() => useLockedToast(figure, { add } as never, false))
    attempt?.('locked')
    attempt?.('kept')
    expect(add.mock.calls.map((call) => call[0].id)).toEqual(['locked', 'locked'])
  })
})
