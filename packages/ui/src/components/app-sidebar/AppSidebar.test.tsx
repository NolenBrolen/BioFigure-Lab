import { fireEvent, screen } from '@testing-library/react'
import axe from 'axe-core'
import { LayoutGrid, MessageSquare, Swords } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { AppSidebar, sidebarRowClass } from './AppSidebar'

const pages = [
  { id: 'figures', label: 'Your figures', icon: LayoutGrid, href: './' },
  { id: 'arena', label: 'Icon Arena', icon: Swords, href: '#/arena', badge: '340' },
]

function show(value = 'figures') {
  const onSelect = vi.fn()
  const result = setup(
    <AppSidebar
      brand={<span>BioFigure Lab</span>}
      pages={pages}
      value={value}
      onSelect={onSelect}
      footer={{
        heading: 'Help',
        items: (
          <button type="button" className={sidebarRowClass}>
            <MessageSquare aria-hidden="true" /> Feedback
          </button>
        ),
      }}
    >
      <p>Your arena progress</p>
    </AppSidebar>,
  )
  return { ...result, onSelect }
}

describe('AppSidebar', () => {
  it('marks the open page and shows a page count', () => {
    show('arena')
    const nav = screen.getByRole('navigation', { name: 'Pages' })
    expect(screen.getByRole('link', { name: /Icon Arena/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Your figures' })).not.toHaveAttribute('aria-current')
    expect(nav).toHaveTextContent('340')
    expect(screen.getByText('Your arena progress')).toBeInTheDocument()
  })

  it('switches page in place on a click, and leaves a new-tab click to the browser', async () => {
    const { user, onSelect } = show()
    const arena = screen.getByRole('link', { name: /Icon Arena/ })
    expect(arena).toHaveAttribute('href', '#/arena')
    await user.click(arena)
    expect(onSelect).toHaveBeenCalledWith('arena')
    fireEvent.click(arena, { ctrlKey: true })
    expect(onSelect).toHaveBeenCalledOnce()
  })

  it('has nothing axe objects to', async () => {
    show()
    const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
    expect(result.violations).toEqual([])
  })
})
