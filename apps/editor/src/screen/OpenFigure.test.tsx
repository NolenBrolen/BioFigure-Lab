// A link to a figure: one that's there opens, one that isn't goes to Your figures and says why (BIO-169).
import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FigureStore } from '../editor/storage'
import { OpenFigure } from './OpenFigure'

afterEach(cleanup)
beforeEach(() => history.replaceState(null, '', '/app/'))

const newStore = () => new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange })
const screens = { Editor: () => <p>The editor</p>, Viewer: () => <p>The viewer</p> }

function openLink(id: string, store: FigureStore) {
  history.pushState(null, '', `/app/#/figure/${id}`)
  render(
    <ToastProvider>
      <OpenFigure id={id} store={store} ready={Promise.resolve()} screens={screens} onBack={vi.fn()} onOpen={vi.fn()} />
      <ToastViewport />
    </ToastProvider>,
  )
}

async function expectNotFound() {
  expect(await screen.findByText('Figure not found')).toBeInTheDocument()
  expect(screen.getByText('It may have been deleted, or saved in another browser or account.')).toBeInTheDocument()
  await waitFor(() => expect(window.location.hash).toBe(''))
}

describe('opening a link to a figure', () => {
  it('goes to Your figures and says why for a figure that is not here, without keeping the bad link in history', async () => {
    const before = history.length
    openLink('does-not-exist', newStore())
    await expectNotFound()
    // Only the link itself was added, and it was replaced: Back doesn't return to the missing figure.
    expect(history.length).toBe(before + 1)
  })

  it('says the same for a deleted figure', async () => {
    const store = newStore()
    const figure = await store.create({ width: 85, height: 60 })
    await store.remove(figure.id)
    openLink(figure.id, store)
    await expectNotFound()
  })

  it('opens a figure that is here, with no message', async () => {
    const store = newStore()
    const figure = await store.create({ width: 85, height: 60 })
    openLink(figure.id, store)
    expect(await screen.findByText('The editor')).toBeInTheDocument()
    expect(screen.queryByText('Figure not found')).not.toBeInTheDocument()
  })
})
