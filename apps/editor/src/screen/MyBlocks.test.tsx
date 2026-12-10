import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { APP_EVENT } from '../app-events'
import type { FigureCanvas } from '../editor/FigureCanvas'
import { FigureStore } from '../editor/storage'
import { MyBlocks } from './MyBlocks'

let clock = 1000
let store: FigureStore
afterEach(() => {
  // Leave the screen before the database closes, or a reload in flight finds it shut.
  cleanup()
  store.close()
})

const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } }
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="100%" height="100%" aria-hidden="true"><rect width="10" height="10"/></svg>'

async function renderList(names: string[], extra: { fresh?: string; onTake?: () => void } = {}) {
  store = new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, () => (clock += 1))
  const saved = []
  for (const name of names) saved.push(await store.blocks.add(name, { objects: [{ type: 'Rect', name }], svg: SVG }))
  const figure = { placeSavedBlock: vi.fn(() => Promise.resolve()) }
  const view = (fresh?: string) => (
    <ToastProvider>
      <MyBlocks store={store.blocks} figure={figure as unknown as FigureCanvas} fresh={fresh} onTake={extra.onTake} />
      <ToastViewport />
    </ToastProvider>
  )
  const result = render(view(extra.fresh))
  return { figure, saved, rerender: (fresh?: string) => result.rerender(view(fresh)) }
}

const rowNames = () => screen.queryAllByRole('listitem').map((row) => within(row).queryAllByRole('button').at(0)?.textContent)

describe('My blocks', () => {
  it('says what to do while nothing is saved', async () => {
    await renderList([])
    // While the list is still being read there is only a placeholder, so the message never flashes (BIO-162).
    expect(screen.queryByText('Select something on the page and choose Save as block.')).toBeNull()
    expect(screen.getByText('Loading your blocks')).toBeInTheDocument()
    expect(await screen.findByText('Select something on the page and choose Save as block.')).toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('lists saved blocks newest first with their count, and a click places a copy of the one clicked', async () => {
    const { figure, saved } = await renderList(['Dosing', 'Spin'])
    expect(await screen.findByRole('button', { name: 'Spin' })).toBeInTheDocument()
    expect(rowNames()).toEqual(['Spin', 'Dosing'])
    expect(screen.getByText('2')).toBeInTheDocument()
    // Pressing Enter on the row (a click with no mouse) places it at once.
    fireEvent.click(screen.getByRole('button', { name: 'Dosing' }), { detail: 0 })
    expect(figure.placeSavedBlock).toHaveBeenCalledWith(saved[0]?.objects)
  })

  it('tells the statistics script a saved block was placed, never which one', async () => {
    const heard: unknown[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent).detail)
    window.addEventListener(APP_EVENT, listen)
    try {
      await renderList(['Dosing secret name'])
      fireEvent.click(await screen.findByRole('button', { name: 'Dosing secret name' }), { detail: 0 })
      await waitFor(() => expect(heard).toEqual([{ name: 'block_used', value: 'saved' }]))
    } finally {
      window.removeEventListener(APP_EVENT, listen)
    }
  })

  it('deleting shows an Undo toast, and Undo puts the block back in the same place', async () => {
    await renderList(['One', 'Two', 'Three'])
    await screen.findByRole('button', { name: 'Three' })
    expect(rowNames()).toEqual(['Three', 'Two', 'One'])
    fireEvent.click(screen.getByRole('button', { name: 'Delete Two' }))
    expect(await screen.findByText('Block deleted')).toBeInTheDocument()
    await waitFor(() => expect(rowNames()).toEqual(['Three', 'One']))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(rowNames()).toEqual(['Three', 'Two', 'One']))
  })

  it('a block just saved has its name open, all selected: typing over it and pressing Enter renames it, Escape keeps the old name', async () => {
    const onTake = vi.fn()
    const { saved, rerender } = await renderList(['Block 1', 'Block 2'], { onTake })
    const fresh = saved[1]!
    rerender(fresh.id)
    const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Block name' })
    expect(field).toHaveFocus()
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Block 2'.length])
    expect(onTake).toHaveBeenCalled()
    fireEvent.change(field, { target: { value: 'Western blot' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(await screen.findByRole('button', { name: 'Western blot' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()

    // Double-clicking a name opens it again; Escape keeps what it was.
    fireEvent.doubleClick(screen.getByRole('button', { name: 'Western blot' }))
    const again = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Block name' })
    fireEvent.change(again, { target: { value: 'Something else' } })
    fireEvent.keyDown(again, { key: 'Escape' })
    expect(await screen.findByRole('button', { name: 'Western blot' })).toBeInTheDocument()
  })

  it('has nothing axe objects to, with blocks (one being named)', async () => {
    const { saved, rerender } = await renderList(['Dosing', 'Spin'])
    await screen.findByRole('button', { name: 'Spin' })
    expect((await axe.run(document.body, AXE)).violations).toEqual([])
    rerender(saved[0]?.id)
    await screen.findByRole('textbox', { name: 'Block name' })
    expect((await axe.run(document.body, AXE)).violations).toEqual([])
  })

  it('has nothing axe objects to, with nothing saved', async () => {
    await renderList([])
    await screen.findByText('Select something on the page and choose Save as block.')
    expect((await axe.run(document.body, AXE)).violations).toEqual([])
  })
})
