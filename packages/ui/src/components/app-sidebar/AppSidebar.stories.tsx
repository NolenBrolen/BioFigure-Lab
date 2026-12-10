import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayoutGrid, MessageSquare, Swords } from 'lucide-react'
import { useState } from 'react'

import { AppMenuButton, AppMenuDrawer } from './AppMenuDrawer'
import { AppSidebar, sidebarRowClass } from './AppSidebar'

/** The left side of the app's home (design B, BIO-110): your figures and the Icon Arena. Phones open the same in a drawer from a ☰ button (BIO-128). */
const meta = {
  title: 'Components/App sidebar',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const pages = [
  { id: 'figures', label: 'Your figures', short: 'Figures', icon: LayoutGrid, href: '#' },
  { id: 'arena', label: 'Icon Arena', short: 'Arena', icon: Swords, href: '#/arena', badge: '340' },
]

export const Sidebar: Story = {
  render: function Render() {
    const [page, setPage] = useState('figures')
    return (
      <div className="flex h-screen">
        <AppSidebar
          brand={<span className="font-semibold">BioFigure Lab</span>}
          pages={pages}
          value={page}
          onSelect={setPage}
          footer={{
            heading: 'Help',
            items: (
              <button type="button" className={`${sidebarRowClass} text-muted-foreground hover:bg-accent`}>
                <MessageSquare aria-hidden="true" /> Feedback
              </button>
            ),
          }}
        >
          <div className="rounded-lg border p-3">
            <p className="text-xs font-semibold">Your arena progress</p>
            <p className="mt-0.5 text-xs text-muted-foreground">12 icons checked</p>
          </div>
        </AppSidebar>
      </div>
    )
  },
}

export const PhoneMenu: Story = {
  name: 'Phone menu',
  render: function Render() {
    const [page, setPage] = useState('figures')
    const [open, setOpen] = useState(true)
    return (
      <div className="flex h-screen flex-col">
        <header className="flex h-(--topbar-height) items-center gap-2 border-b bg-panel pr-4 pl-1 text-sm">
          <AppMenuButton onClick={() => setOpen(true)} />
          <span className="font-semibold">{pages.find((p) => p.id === page)?.label}</span>
        </header>
        <AppMenuDrawer
          brand={<span className="font-semibold">BioFigure Lab</span>}
          pages={pages}
          value={page}
          onSelect={setPage}
          open={open}
          onOpenChange={setOpen}
          footer={{
            heading: 'Help',
            items: (
              <button type="button" className={`${sidebarRowClass} text-muted-foreground hover:bg-accent`}>
                <MessageSquare aria-hidden="true" /> Feedback
              </button>
            ),
          }}
        >
          <div className="rounded-lg border p-3">
            <p className="text-xs font-semibold">Your arena progress</p>
            <p className="mt-0.5 text-xs text-muted-foreground">12 icons checked</p>
          </div>
        </AppMenuDrawer>
      </div>
    )
  },
}
