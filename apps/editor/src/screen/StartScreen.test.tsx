import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { APP_EVENT } from '../app-events'
import { EXAMPLE_ID } from '../editor/example-seed'
import { FigureStore } from '../editor/storage'
import { StartScreen, type HomePage } from './StartScreen'

const leave = vi.hoisted(() => vi.fn(() => Promise.resolve()))

// The start screen without the live site's account and sync, but with the shared-figures slot (a stub: no Share dialog, no faces).
vi.mock('../site/site', async () => {
  const { noSite } = await import('../site/no-site')
  return { site: { ...noSite, SharedFigures: { Filter: () => null, Faces: () => null, ShareDialog: () => null, leave } } }
})

let store: FigureStore
afterEach(() => {
  store.close()
  leave.mockClear()
})

const OWNER = { id: 'ana', name: 'Ana López', email: 'ana@example.com', image: null }

async function setup({ shared = false } = {}) {
  store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
  const made = await store.create({ width: 85, height: 60 }, 'Western blot')
  if (shared) await store.setAccess(made.id, { role: 'edit', owner: OWNER, shared: [] })
  const user = userEvent.setup()
  render(
    <TooltipProvider delay={0}>
      <ToastProvider>
        <StartScreen store={store} ready={Promise.resolve()} onOpen={vi.fn()} />
        <ToastViewport />
      </ToastProvider>
    </TooltipProvider>,
  )
  const list = await screen.findByRole('list', { name: 'Your figures' })
  return { user, list }
}

async function openMenu(user: ReturnType<typeof userEvent.setup>, name = 'Western blot') {
  await user.click(screen.getByRole('button', { name: `More options for ${name}` }))
  return screen.findByRole('menu')
}

/** The delete question's own Delete button (the card menu's Delete opens the question first). */
async function confirmDelete(user: ReturnType<typeof userEvent.setup>) {
  const question = await screen.findByRole('dialog', { name: 'Delete this figure?' })
  await user.click(within(question).getByRole('button', { name: 'Delete' }))
}

const names = async () => (await store.list()).map((figure) => figure.name)

describe('what the statistics script hears about templates', () => {
  it('hears the template by its id, not its name, once the figure is made', async () => {
    const heard: unknown[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent).detail)
    window.addEventListener(APP_EVENT, listen)
    // The dialog's height animation watches its content's size.
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
    try {
      const { user } = await setup()
      await user.click(screen.getAllByRole('button', { name: 'New figure' })[0]!)
      await user.click(await screen.findByRole('tab', { name: 'From a template' }))
      await user.click(await screen.findByText('Cell cycle'))
      await user.click(screen.getByRole('button', { name: 'Create' }))
      await waitFor(() => expect(heard).toEqual([{ name: 'figure_created', value: 'template' }, { name: 'template_used', value: 'cell-cycle' }]))
    } finally {
      vi.unstubAllGlobals()
      window.removeEventListener(APP_EVENT, listen)
    }
  })
})

describe('the example figure (BIO-158)', () => {
  it('shows no edit time until it is changed', async () => {
    const { list } = await setup()
    await store.createFrom({ name: 'Example figure', page: { width: 174, height: 98 }, slides: [] }, EXAMPLE_ID)
    const card = (await within(list).findByText('Example figure', { selector: 'li span' })).closest('li')!
    expect(card).not.toHaveTextContent('Edited')
    await new Promise((resolve) => setTimeout(resolve, 5))
    await store.save(EXAMPLE_ID, { name: 'My example' })
    const changed = (await within(list).findByText('My example', { selector: 'li span' })).closest('li')!
    expect(changed).toHaveTextContent('Edited just now')
  })
})

describe('the figure card menu (BIO-144)', () => {
  it('asks first; Cancel keeps the figure, Delete moves it to Recently deleted with an Undo toast, and Undo brings it back', async () => {
    const { user } = await setup()
    const menu = await openMenu(user)
    await user.click(within(menu).getByRole('menuitem', { name: 'Delete' }))
    const question = await screen.findByRole('dialog', { name: 'Delete this figure?' })
    expect(question).toHaveTextContent('“Western blot” moves to Recently deleted')
    // Nothing is deleted while the question is up, and Cancel leaves it as it was.
    expect(await store.list()).toHaveLength(1)
    await user.click(within(question).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete this figure?' })).toBeNull())
    expect(await store.list()).toHaveLength(1)
    expect(screen.queryByText('Moved to Recently deleted')).toBeNull()

    await user.click(within(await openMenu(user)).getByRole('menuitem', { name: 'Delete' }))
    await confirmDelete(user)
    await waitFor(() => expect(screen.queryByText('Western blot', { selector: 'li span' })).toBeNull())
    expect(await store.list()).toHaveLength(0)
    expect(await screen.findByText('Moved to Recently deleted')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect(await store.list()).toHaveLength(1))
    expect(await screen.findByText('Western blot', { selector: 'li span' })).toBeInTheDocument()
  })

  it('renames: Enter saves, Esc cancels, an empty name keeps the old one', async () => {
    const { user, list } = await setup()
    const startRename = async (current: string) => {
      await user.click(within(await openMenu(user, current)).getByRole('menuitem', { name: 'Rename' }))
      const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Figure name' })
      await waitFor(() => expect(field).toHaveFocus())
      return field
    }

    await startRename('Western blot')
    await user.keyboard('{Control>}a{/Control}Northern blot{Enter}')
    expect(await within(list).findByText('Northern blot')).toBeInTheDocument()
    expect(await names()).toEqual(['Northern blot'])

    await startRename('Northern blot')
    await user.keyboard('{Control>}a{/Control}Never saved{Escape}')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(within(list).getByText('Northern blot')).toBeInTheDocument()

    await startRename('Northern blot')
    await user.keyboard('{Control>}a{/Control}   {Enter}')
    expect(within(list).getByText('Northern blot')).toBeInTheDocument()
    expect(await names()).toEqual(['Northern blot'])
  })

  it('duplicates into a "(copy)" figure, and Undo removes the copy', async () => {
    const { user, list } = await setup()
    await user.click(within(await openMenu(user)).getByRole('menuitem', { name: 'Duplicate' }))
    expect(await within(list).findByText('Western blot (copy)')).toBeInTheDocument()
    expect(await screen.findByText('Duplicated')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(within(list).queryByText('Western blot (copy)')).toBeNull())
    expect(await names()).toEqual(['Western blot'])
  })

  it('offers a shared figure Make a copy and Remove from my list, never Rename or Delete, and leaves only after the toast closes', async () => {
    const { user, list } = await setup({ shared: true })
    const menu = await openMenu(user)
    expect(within(menu).getByRole('menuitem', { name: 'Make a copy' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Download' })).toBeInTheDocument()
    for (const name of ['Rename', 'Delete', 'Duplicate']) expect(within(menu).queryByRole('menuitem', { name })).toBeNull()

    await user.click(within(menu).getByRole('menuitem', { name: 'Remove from my list' }))
    await waitFor(() => expect(within(list).queryByText('Western blot')).toBeNull())
    expect(leave).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('Western blot', { selector: 'li span' })).toBeInTheDocument()
    expect(leave).not.toHaveBeenCalled()
  })

  it('opens the same menu on right-click', async () => {
    const { list } = await setup()
    fireEvent.contextMenu(within(list).getByText('Western blot'))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: 'Rename' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
  })

  it.each(['light', 'dark'])('has nothing axe objects to, in %s mode, with a card menu open', async (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      const { user } = await setup()
      await openMenu(user)
      const results = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
      expect(results.violations).toEqual([])
    } finally {
      document.documentElement.classList.remove('dark')
    }
  })
})

describe('the New figure tile (BIO-318)', () => {
  const tileName = /New figure\s*Blank page or template/

  async function setupWith(figures: { name: string; id?: string }[]) {
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
    for (const { name, id } of figures) await store.createFrom({ name, page: { width: 85, height: 60 }, slides: [] }, id)
    const user = userEvent.setup()
    render(
      <TooltipProvider delay={0}>
        <ToastProvider>
          <StartScreen store={store} ready={Promise.resolve()} onOpen={vi.fn()} />
        </ToastProvider>
      </TooltipProvider>,
    )
    const list = await screen.findByRole('list', { name: 'Your figures' })
    return { user, list }
  }

  it('comes first, before the example figure, when it is the only figure', async () => {
    const { list } = await setupWith([{ name: 'Example figure', id: EXAMPLE_ID }])
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]!).getByRole('button', { name: tileName })).toBeInTheDocument()
    expect(items[1]).toHaveTextContent('Example figure')
  })

  it('still comes first when you have figures of your own', async () => {
    const { list } = await setupWith([{ name: 'Example figure', id: EXAMPLE_ID }, { name: 'Western blot' }])
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]!).getByRole('button', { name: tileName })).toBeInTheDocument()
  })

  it('opens the New figure dialog', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
    try {
      const { user } = await setupWith([])
      await user.click(await screen.findByRole('button', { name: tileName }))
      expect(await screen.findByRole('dialog')).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: 'From a template' })).toBeInTheDocument()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('an empty chip (BIO-204)', () => {
  afterEach(() => localStorage.clear())

  it('says why "shared" is empty, and Show all brings the figures back', async () => {
    localStorage.setItem('biofigure-lab:figure-filter', 'shared')
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
    await store.create({ width: 85, height: 60 }, 'Western blot')
    const user = userEvent.setup()
    render(
      <TooltipProvider delay={0}>
        <ToastProvider>
          <StartScreen store={store} ready={Promise.resolve()} signedIn onOpen={vi.fn()} />
        </ToastProvider>
      </TooltipProvider>,
    )
    expect(await screen.findByText('Figures others share with you show up here.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New figure\s*Blank page or template/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Show all' }))
    expect(await screen.findByText('Western blot', { selector: 'li span' })).toBeInTheDocument()
  })

  it('shows the New figure tile under "mine", even with no figures of your own', async () => {
    localStorage.setItem('biofigure-lab:figure-filter', 'mine')
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
    const made = await store.create({ width: 85, height: 60 }, 'Western blot')
    await store.setAccess(made.id, { role: 'edit', owner: OWNER, shared: [] })
    render(
      <TooltipProvider delay={0}>
        <ToastProvider>
          <StartScreen store={store} ready={Promise.resolve()} signedIn onOpen={vi.fn()} />
        </ToastProvider>
      </TooltipProvider>,
    )
    expect(await screen.findByRole('button', { name: /New figure\s*Blank page or template/ })).toBeInTheDocument()
  })

  it('does not hide figures behind a remembered chip when signed out', async () => {
    localStorage.setItem('biofigure-lab:figure-filter', 'shared')
    const { list } = await setup()
    expect(within(list).getByText('Western blot', { selector: 'li span' })).toBeInTheDocument()
  })
})

describe('Recently deleted (BIO-124)', () => {
  // The app keeps the page in the address; this stands in for it.
  const onOpen = vi.fn()
  function Home() {
    const [page, setPage] = useState<HomePage>('figures')
    return <StartScreen store={store} ready={Promise.resolve()} onOpen={onOpen} page={page} onPage={setPage} />
  }
  const renderHome = async (figures = ['Western blot']) => {
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
    for (const name of figures) await store.create({ width: 85, height: 60 }, name)
    onOpen.mockClear()
    const user = userEvent.setup()
    render(
      <TooltipProvider delay={0}>
        <ToastProvider>
          <Home />
          <ToastViewport />
        </ToastProvider>
      </TooltipProvider>,
    )
    await screen.findByRole('list', { name: 'Your figures' })
    return user
  }
  const openFromMenu = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'More' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Recently deleted' }))
  }

  it('lists a deleted figure with the day it goes for good, and Restore brings it back', async () => {
    const user = await renderHome()
    await openFromMenu(user)
    expect(await screen.findByRole('heading', { name: 'Recently deleted' })).toBeInTheDocument()
    expect(screen.getByText('Nothing deleted lately.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Your figures' }))

    const [figure] = await store.list()
    await store.remove(figure!.id)
    await openFromMenu(user)
    const row = (await screen.findByText('Western blot', { selector: 'li span' })).closest('li')!
    const deletedAt = (await store.listDeleted())[0]!.deletedAt!
    const expected = new Date(deletedAt + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })
    expect(row).toHaveTextContent(`Will be permanently deleted on ${expected}`)

    await user.click(within(row).getByRole('button', { name: 'Restore Western blot' }))
    await waitFor(async () => expect(await names()).toEqual(['Western blot']))
    expect(screen.queryByText('Western blot', { selector: 'li span' })).not.toBeInTheDocument()
  })

  it('opens the page from the View button in the delete toast', async () => {
    const user = await renderHome()
    await user.click(await screen.findByRole('button', { name: 'More options for Western blot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await confirmDelete(user)
    await user.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByRole('heading', { name: 'Recently deleted' })).toBeInTheDocument()
    expect(await screen.findByText('Western blot', { selector: 'li span' })).toBeInTheDocument()
  })

  it('moves the keyboard cursor to the back button after Restore, and the Restored toast has Open', async () => {
    const user = await renderHome()
    const [figure] = await store.list()
    await store.remove(figure!.id)
    await openFromMenu(user)
    await user.click(await screen.findByRole('button', { name: 'Restore Western blot' }))
    // The Restore button went with its row; the cursor must not fall to the page body.
    expect(screen.getByRole('button', { name: 'Your figures' })).toHaveFocus()
    expect(await screen.findByText('Restored')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Open' }))
    expect(onOpen).toHaveBeenCalledWith(figure!.id)
  })

  it('shows "Deleted by its owner" instead of Restore for a figure shared with you', async () => {
    const user = await renderHome(['Mine', 'Theirs'])
    const theirs = (await store.list()).find((figure) => figure.name === 'Theirs')!
    await store.setAccess(theirs.id, { role: 'edit', owner: OWNER, shared: [] })
    await store.remove(theirs.id)
    const mine = (await store.list()).find((figure) => figure.name === 'Mine')!
    await store.remove(mine.id)
    await openFromMenu(user)
    const row = (await screen.findByText('Theirs', { selector: 'li span' })).closest('li')!
    expect(within(row).getByText('Deleted by its owner')).toBeInTheDocument()
    expect(within(row).queryByRole('button')).toBeNull()
    // Only the figure that is yours can be restored.
    expect(screen.getAllByRole('button', { name: /^Restore / })).toHaveLength(1)
  })

  it('closes every delete toast when the page opens, not only the one whose View was clicked', async () => {
    const user = await renderHome(['Western blot', 'Gel'])
    for (const name of ['Western blot', 'Gel']) {
      await user.click(await screen.findByRole('button', { name: `More options for ${name}` }))
      await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
      await confirmDelete(user)
      await waitFor(() => expect(screen.queryByText(name, { selector: 'li span' })).toBeNull())
    }
    await waitFor(() => expect(screen.getAllByText('Moved to Recently deleted')).toHaveLength(2))
    await user.click(screen.getAllByRole('button', { name: 'View' })[0]!)
    expect(await screen.findByRole('heading', { name: 'Recently deleted' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Moved to Recently deleted')).toBeNull())
  })

  it('removes figures deleted more than 30 days ago when it opens', async () => {
    store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, () => clockNow)
    clockNow = Date.now() - 40 * 24 * 60 * 60 * 1000
    const old = await store.create({ width: 85, height: 60 }, 'Long gone')
    await store.remove(old.id)
    clockNow = Date.now()
    render(
      <TooltipProvider delay={0}>
        <ToastProvider>
          <StartScreen store={store} ready={Promise.resolve()} onOpen={vi.fn()} />
        </ToastProvider>
      </TooltipProvider>,
    )
    await waitFor(async () => expect(await store.getStored(old.id)).toBeUndefined())
  })
})

let clockNow = Date.now()
