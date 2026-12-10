/*
 * BIO-203: a narrow phone has no room for every button beside the figure's
 * name, so Share and Feedback move into a ⋯ menu.
 */
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { PHONE_QUERY } from '@biofigure-lab/ui/lib/use-media-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TopBar } from './TopBar'

vi.mock('../site/site', async () => ({ site: (await import('../site/no-site')).noSite }))

afterEach(() => vi.restoreAllMocks())

function setup({ narrow }: { narrow: boolean }) {
  if (narrow) {
    const real = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === PHONE_QUERY ? ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(query),
    )
  }
  const onShare = vi.fn()
  const onFeedback = vi.fn()
  const nothing = () => undefined
  render(
    <TooltipProvider delay={0}>
      <TopBar name="Western blot" onRename={nothing} onBack={nothing} saveFailed={false} canUndo canRedo onUndo={nothing} onRedo={nothing} onExport={nothing} onShare={onShare} onFeedback={onFeedback} theme="light" onToggleTheme={nothing} compact />
    </TooltipProvider>,
  )
  return { user: userEvent.setup(), onShare, onFeedback }
}

describe('the phone top bar (BIO-203)', () => {
  it('puts Share and Feedback in a ⋯ menu on a narrow phone', async () => {
    const { user, onShare, onFeedback } = setup({ narrow: true })
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Feedback' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Share' }))
    expect(onShare).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Feedback' }))
    expect(onFeedback).toHaveBeenCalled()
  })

  it('keeps them as buttons where there is room (a tablet)', () => {
    setup({ narrow: false })
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Feedback' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
  })
})
