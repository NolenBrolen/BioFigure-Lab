// The view-only screen (BIO-199): an update from the owner keeps the slide being looked at, and a double click makes one copy.
import '../test/canvas-stub'

import { ToastProvider } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { describe, expect, it, vi } from 'vitest'

import { FigureStore } from '../editor/storage'
import { OpenFigure } from './OpenFigure'
import { ViewerScreen } from './ViewerScreen'

vi.mock('../site/site', async () => ({ site: (await import('../site/no-site')).noSite }))

const owner = { id: 'owner', name: 'Ada', email: 'ada@example.com', image: null }

async function sharedFigure() {
  const store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
  const made = await store.create({ width: 85, height: 60 }, 'Western blot')
  await store.save(made.id, { slides: [made.slides[0]!, { id: 'second', canvas: '{"objects":[]}' }] })
  await store.setAccess(made.id, { role: 'view', owner, shared: [] })
  return { store, figure: (await store.get(made.id))! }
}

const wrapped = (children: React.ReactNode) => (
  <TooltipProvider delay={0}>
    <ToastProvider>{children}</ToastProvider>
  </TooltipProvider>
)
const slide = (number: number) => screen.getByRole('button', { name: `Slide ${number}` })

describe('the view-only screen', () => {
  it('keeps showing the picked slide when the owner’s change arrives', async () => {
    const user = userEvent.setup()
    const { store, figure } = await sharedFigure()
    const screens = { Editor: () => <p>The editor</p>, Viewer: ViewerScreen }
    render(wrapped(<OpenFigure id={figure.id} store={store} ready={Promise.resolve()} screens={screens} onBack={vi.fn()} onOpen={vi.fn()} />))
    await user.click(await screen.findByRole('button', { name: 'Slide 2' }))
    expect(slide(2)).toHaveAttribute('aria-current', 'true')

    // What sync does when the owner renamed the figure.
    const record = await store.syncRecord(figure.id)
    await act(() => store.applySync({ ...figure, name: 'Western blot, final' }, record?.base as never, false, figure.updatedAt))

    expect(await screen.findByRole('heading', { name: 'Western blot, final' })).toBeInTheDocument()
    expect(slide(2)).toHaveAttribute('aria-current', 'true')
  })

  it('makes one copy on a double click', async () => {
    const user = userEvent.setup()
    const { store, figure } = await sharedFigure()
    const createFrom = vi.spyOn(store, 'createFrom')
    const onOpen = vi.fn<(id: string) => void>()
    render(wrapped(<ViewerScreen figure={figure} store={store} onBack={vi.fn()} onOpen={onOpen} />))

    await user.dblClick(screen.getByRole('button', { name: 'Make a copy' }))

    await waitFor(() => expect(onOpen).toHaveBeenCalled())
    expect(createFrom).toHaveBeenCalledTimes(1)
  })

  describe('zoom', () => {
    const shown = () => Number.parseInt(screen.getByText(/^\d+%$/).textContent ?? '0', 10)
    const open = async () => {
      const { store, figure } = await sharedFigure()
      render(wrapped(<ViewerScreen figure={figure} store={store} onBack={vi.fn()} onOpen={vi.fn()} />))
      await waitFor(() => expect(shown()).toBeGreaterThan(0))
    }

    it('zooms in and out with the buttons', async () => {
      const user = userEvent.setup()
      await open()
      const start = shown()
      await user.click(screen.getByRole('button', { name: 'Zoom in' }))
      const bigger = shown()
      expect(bigger).toBeGreaterThan(start)
      await user.click(screen.getByRole('button', { name: 'Zoom out' }))
      expect(shown()).toBeLessThan(bigger)
    })

    it('zooms in with Ctrl and =', async () => {
      const user = userEvent.setup()
      await open()
      const start = shown()
      await user.keyboard('{Control>}={/Control}')
      expect(shown()).toBeGreaterThan(start)
    })

    it('returns to the fitted size with Fit page', async () => {
      const user = userEvent.setup()
      await open()
      const start = shown()
      await user.click(screen.getByRole('button', { name: 'Zoom in' }))
      await user.click(screen.getByRole('button', { name: 'Zoom in' }))
      expect(shown()).toBeGreaterThan(start)
      await user.click(screen.getByRole('button', { name: 'Fit page' }))
      expect(shown()).toBe(start)
    })
  })
})
