import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setLanguage } from '@biofigure-lab/i18n'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { APP_EVENT } from '../app-events'
import type { LibraryIcon } from '../editor/icon-library'
import { LibraryPanel } from './LibraryPanel'

// Pictures are fetched one by one in the real panel; the tests only need the names.
vi.mock('./useIconSvg', () => ({ useIconSvg: () => undefined }))

const icons: LibraryIcon[] = [
  { id: 'cells/test', name: 'Cell sample', category: 'cells', keywords: ['shared'] },
  { id: 'animals/test', name: 'Mouse sample', category: 'animals', keywords: ['shared'] },
]

function setup(onAdd = vi.fn()) {
  const user = userEvent.setup()
  render(
    <TooltipProvider delay={0}>
      <LibraryPanel icons={icons} onAdd={onAdd} />
    </TooltipProvider>,
  )
  return { user, onAdd, search: () => screen.getByRole('searchbox', { name: 'Search icons' }) }
}

describe('what the statistics script hears about searches', () => {
  it('announces the typed words and whether any icon in the whole library matched, also from inside a collection', async () => {
    const heard: unknown[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent).detail)
    window.addEventListener(APP_EVENT, listen)
    try {
      const { user, search } = setup()
      await user.click(screen.getByRole('button', { name: 'Cells' }))
      await user.type(search(), 'mouse')
      // The open collection shows no mouse, but the library has one
      expect(screen.queryByRole('button', { name: /Mouse sample/ })).toBeNull()
      expect(heard.at(-1)).toEqual({ name: 'icon_search', value: 'mouse', found: true })
      await user.clear(search())
      expect(heard.at(-1)).toEqual({ name: 'icon_search', value: '', found: true })
      await user.type(search(), 'unicorn')
      expect(heard.at(-1)).toEqual({ name: 'icon_search', value: 'unicorn', found: false })
    } finally {
      window.removeEventListener(APP_EVENT, listen)
    }
  })
})

describe('icon collections (BIO-92)', () => {
  it('starts on the list of collections, without any icons', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Cells' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Animals' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cell sample/ })).toBeNull()
  })

  it('opens a collection, adds an icon from it, and goes back to the list', async () => {
    const { user, onAdd } = setup()
    await user.click(screen.getByRole('button', { name: 'Animals' }))
    expect(screen.queryByRole('button', { name: /Cell sample/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: /Mouse sample/ }))
    expect(onAdd).toHaveBeenCalledWith(icons[1])
    await user.click(screen.getByRole('button', { name: 'Back to collections' }))
    expect(screen.getByRole('button', { name: 'Cells' })).toBeInTheDocument()
  })

  it('searches every collection from the list, and the list returns when the search is cleared', async () => {
    const { user, search } = setup()
    await user.type(search(), 'shared')
    expect(screen.getByRole('button', { name: /Cell sample/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mouse sample/ })).toBeInTheDocument()
    await user.clear(search())
    expect(screen.getByRole('button', { name: 'Cells' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cell sample/ })).toBeNull()
  })

  it('searches only inside an open collection, and going back clears the search', async () => {
    const { user, search } = setup()
    await user.click(screen.getByRole('button', { name: 'Cells' }))
    await user.type(search(), 'mouse')
    expect(screen.queryByRole('button', { name: /Mouse sample/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Back to collections' }))
    expect(search()).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Animals' })).toBeInTheDocument()
  })
})

describe('the list keeps its place (BIO-159)', () => {
  it('scrolls back to where it was when it shows again after being hidden', async () => {
    let resized: () => void = () => undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    let height = 500
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => height)
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /Cells/ }))
    const list = screen.getByRole('region', { name: 'Cells' }).parentElement!
    list.scrollTop = 320
    fireEvent.scroll(list)
    // Hidden behind another panel: no height, and the browser forgets the place.
    height = 0
    resized()
    list.scrollTop = 0
    height = 500
    resized()
    expect(list.scrollTop).toBe(320)
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
})

describe('icon names in German (BIO-190)', () => {
  afterEach(() => setLanguage('en'))

  // The public source copy has no icons folder, so no German names to show.
  const hasGerman = Object.keys(import.meta.glob('../../../../icons/locales/de.json')).length > 0

  it.runIf(hasGerman)('shows German names and finds icons by them, while the placed icon keeps its English name', async () => {
    const mouse: LibraryIcon = { id: 'animals/test-mouse', name: 'Mouse, side', category: 'animals', keywords: ['mouse'] }
    const onAdd = vi.fn()
    const user = userEvent.setup()
    await setLanguage('de')
    render(
      <TooltipProvider delay={0}>
        <LibraryPanel icons={[mouse, icons[0]!]} onAdd={onAdd} />
      </TooltipProvider>,
    )
    // The language file loads on its own; the collection row then shows the German title.
    await user.click(await screen.findByRole('button', { name: 'Tiere' }))
    await user.click(await screen.findByRole('button', { name: /Maus, seitlich/ }))
    expect(onAdd).toHaveBeenCalledWith(mouse)
    await user.click(screen.getByRole('button', { name: 'Zurück zu den Sammlungen' }))
    await user.type(screen.getByRole('searchbox'), 'Maus')
    expect(await screen.findByRole('button', { name: /Maus, seitlich/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cell sample/ })).toBeNull()
  })
})
