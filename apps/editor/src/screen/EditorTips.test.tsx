import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EditorTips, SEEN_TIPS_KEY } from './EditorTips'

const dots = () => [...document.querySelectorAll('[data-tip-dot]')].map((dot) => dot.getAttribute('data-tip-dot'))

describe('EditorTips', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 100, width: 80, height: 30 }))
  })
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('keeps the Sequences tip back until the Blocks tip has been seen, then opens it by itself', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button" data-feature-tip="blocks">
          Blocks
        </button>
        <button type="button" data-feature-tip="sequences">
          Sequences
        </button>
        <button type="button">Elsewhere</button>
        <EditorTips ids={['blocks', 'sequences']} />
      </>,
    )
    expect(dots()).toEqual(['blocks'])
    await user.click(screen.getByRole('button', { name: 'Blocks' }))
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(dots()).toEqual([])
    expect(JSON.parse(localStorage.getItem(SEEN_TIPS_KEY) ?? '[]')).toEqual(['blocks'])
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sequences'))
  })
})
