import { screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { LayoutGrid, Swords } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { AppMenuButton, AppMenuDrawer } from './AppMenuDrawer'

const pages = [
  { id: 'figures', label: 'Your figures', icon: LayoutGrid, href: './' },
  { id: 'arena', label: 'Icon Arena', icon: Swords, href: '#/arena', badge: '340' },
]

function Phone({ onSelect }: { onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <AppMenuButton onClick={() => setOpen(true)} />
      <AppMenuDrawer brand={<span>BioFigure Lab</span>} pages={pages} value="figures" onSelect={onSelect} open={open} onOpenChange={setOpen} />
    </>
  )
}

describe('AppMenuDrawer', () => {
  it('opens the pages from the ☰ button, and picking one switches to it and closes the menu', async () => {
    const onSelect = vi.fn()
    const { user } = setup(<Phone onSelect={onSelect} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    const menu = await screen.findByRole('dialog', { name: 'Menu' })
    expect(screen.getByRole('link', { name: 'Your figures' })).toHaveAttribute('aria-current', 'page')
    expect((await axe.run(menu, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([])
    await user.click(screen.getByRole('link', { name: /Icon Arena/ }))
    expect(onSelect).toHaveBeenCalledWith('arena')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes with Escape without switching page', async () => {
    const onSelect = vi.fn()
    const { user } = setup(<Phone onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    await screen.findByRole('dialog', { name: 'Menu' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onSelect).not.toHaveBeenCalled()
  })
})
