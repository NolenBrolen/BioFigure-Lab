import { ToastProvider } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { APP_EVENT } from '../app-events'
import type { Block } from '../editor/blocks'
import type { FigureCanvas } from '../editor/FigureCanvas'
import type { SavedBlockStore } from '../editor/storage'
import { BLOCK_KINDS, BlocksView, blockMatches, type BlockKind } from './BlocksView'

// Plain pictures: the tests are about the list, not the drawings.
const make = () => ({}) as Block
const kinds: BlockKind[] = [
  { id: 'cycle', name: 'Cycle', blocks: [{ id: 'ring', name: 'Ring', title: 'Add a cycle on a ring', make, picture: () => '<svg></svg>' }, { id: 'loop', name: 'Loop of cards', title: 'Add a cycle in cards', make, picture: () => '<svg></svg>' }] },
  { id: 'callouts', name: 'Callouts', blocks: [{ id: 'lens', name: 'Zoom lens', title: 'Add a round zoom inset', make, picture: () => '<svg></svg>' }] },
]

function setup() {
  const user = userEvent.setup()
  const addBlock = vi.fn()
  render(
    <TooltipProvider delay={0}>
      <BlocksView figure={{ addBlock } as unknown as FigureCanvas} open={false} onBack={() => {}} kinds={kinds} />
    </TooltipProvider>,
  )
  return { user, addBlock, search: () => screen.getByRole('searchbox', { name: 'Search blocks' }) }
}

describe('what the statistics script hears about blocks', () => {
  it('hears the card that was clicked, by its id, only when there is a page to put it on', async () => {
    const heard: unknown[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent).detail)
    window.addEventListener(APP_EVENT, listen)
    try {
      const { user } = setup()
      await user.click(screen.getByRole('button', { name: /Cycle/ }))
      await user.click(screen.getByRole('button', { name: 'Loop of cards' }))
      expect(heard).toEqual([{ name: 'block_used', value: 'loop' }])
    } finally {
      window.removeEventListener(APP_EVENT, listen)
    }
  })

  it('names every built-in block with an id that stays the same in every language, and that the statistics accept', () => {
    const ids = BLOCK_KINDS.flatMap((kind) => kind.blocks.map((block) => block.id))
    expect(ids.length).toBeGreaterThan(40)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id, id).toMatch(/^[a-z0-9-]{1,64}$/)
  })
})

describe('Blocks list (BIO-121)', () => {
  it('starts on the kinds, each with its count, without any cards', () => {
    setup()
    expect(screen.getByRole('button', { name: /Cycle\s*2/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Callouts\s*1/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ring' })).toBeNull()
  })

  it('opens a kind, places a block from it, and goes back to the kinds', async () => {
    const { user, addBlock } = setup()
    await user.click(screen.getByRole('button', { name: /Cycle/ }))
    expect(screen.queryByRole('button', { name: 'Zoom lens' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Loop of cards' }))
    expect(addBlock).toHaveBeenCalledWith(make)
    await user.click(screen.getByRole('button', { name: 'Back to kinds' }))
    expect(screen.getByRole('button', { name: /Callouts/ })).toBeInTheDocument()
  })

  it('keeps keyboard focus in place: Enter on a kind focuses Back, Back focuses that kind again', async () => {
    const { user } = setup()
    screen.getByRole('button', { name: /Callouts/ }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Back to kinds' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: /Callouts/ })).toHaveFocus()
  })

  it('searches every kind by block name or kind name, says when nothing matches, and the kinds return when cleared', async () => {
    const { user, search } = setup()
    await user.type(search(), 'zoom')
    expect(screen.getByRole('button', { name: 'Zoom lens' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ring' })).toBeNull()
    await user.clear(search())
    await user.type(search(), 'cycle')
    expect(screen.getByRole('button', { name: 'Ring' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Loop of cards' })).toBeInTheDocument()
    await user.clear(search())
    await user.type(search(), 'plate')
    expect(screen.getByText(/No blocks match/)).toBeInTheDocument()
    await user.clear(search())
    expect(screen.getByRole('button', { name: /Cycle/ })).toBeInTheDocument()
  })

  it('searches only inside an open kind, and going back clears the search', async () => {
    const { user, search } = setup()
    await user.click(screen.getByRole('button', { name: /Cycle/ }))
    await user.type(search(), 'zoom')
    expect(screen.queryByRole('button', { name: 'Zoom lens' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Back to kinds' }))
    expect(search()).toHaveValue('')
  })

  it('finds real blocks by words from their name, kind or description', () => {
    const find = (query: string) => BLOCK_KINDS.flatMap((kind) => kind.blocks.filter((block) => blockMatches(block, kind, query)).map((block) => block.id))
    expect(find('well')).toEqual(expect.arrayContaining(['plate-plate', 'plate-grid', 'plate-labeled']))
    expect(find('zoom')).toEqual(['callout-lens', 'callout-frame', 'callout-pin'])
    expect(find('cards cycle')).toEqual(['cycle-loop'])
  })
})

it('finds a layout by its size however it is typed: × or x, with spaces or without (BIO-161)', () => {
  const layouts = BLOCK_KINDS.find((kind) => kind.id === 'graph-layouts')!
  const found = (query: string) => layouts.blocks.filter((block) => blockMatches(block, layouts, query)).map((block) => block.name)
  for (const query of ['2 × 2', '2 x 2', '2x2', '2×2']) expect(found(query), query).toEqual(['2 × 2'])
  // Half typed, it already narrows to the sizes starting with 2.
  expect(found('2 x')).toEqual(['2 × 2', '2 × 3'])
})

describe('a block just saved (BIO-162)', () => {
  it('shows the list with My blocks, also when a kind was open', async () => {
    const user = userEvent.setup()
    const store = { list: () => Promise.resolve([{ id: 'new', name: 'Block 1', svg: '<svg></svg>', objects: [] }]), subscribe: () => () => {} } as unknown as SavedBlockStore
    const view = (fresh?: string) => (
      <TooltipProvider delay={0}>
        <ToastProvider>
          <BlocksView figure={null} open={false} onBack={() => {}} kinds={kinds} mine={{ store, fresh }} />
        </ToastProvider>
      </TooltipProvider>
    )
    const { rerender } = render(view())
    await user.click(screen.getByRole('button', { name: /Cycle/ }))
    expect(screen.queryByRole('region', { name: 'My blocks' })).toBeNull()
    rerender(view('new'))
    expect(await screen.findByRole('textbox', { name: 'Block name' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Back to kinds' })).toBeNull()
  })
})
